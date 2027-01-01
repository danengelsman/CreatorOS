import { deleteObject, getBlob, getMetadata, list, ref } from 'firebase/storage';
import { auth, storage } from '../firebase';

const formats = { jpg: 'image/jpeg', mp4: 'video/mp4', mov: 'video/quicktime' } as const;
export interface PhoneAsset {
  path: string;
  size: number;
  created: string;
  generation: string;
  type: string;
  name: string;
}

function folder(uid: string) {
  if (!uid || auth.currentUser?.uid !== uid || uid.includes('/') || uid === '.' || uid === '..')
    throw new Error('Account changed');
  return 'library/' + uid;
}

export function parsePhoneAsset(
  uid: string,
  meta: {
    fullPath: string;
    size: number;
    contentType?: string;
    timeCreated: string;
    generation: string;
  },
): PhoneAsset {
  const path = meta.fullPath;
  const name = path.split('/').pop() ?? '';
  const ext = name.slice(-3) as keyof typeof formats;
  if (
    path !== folder(uid) + '/' + name ||
    !/^[a-f0-9]{64}\.(jpg|mp4|mov)$/.test(name) ||
    meta.contentType !== formats[ext] ||
    !Number.isSafeInteger(meta.size) ||
    meta.size <= 0 ||
    meta.size > (ext === 'jpg' ? 10 : 80) * 1024 * 1024 ||
    !meta.generation ||
    !Number.isFinite(Date.parse(meta.timeCreated))
  )
    throw new Error('Invalid phone file');
  return {
    path,
    type: formats[ext],
    size: meta.size,
    created: meta.timeCreated,
    generation: meta.generation,
    name: 'Bravlo-' + name.slice(0, 8) + '.' + ext,
  };
}

export async function phonePage(uid: string, pageToken?: string) {
  const prefix = folder(uid);
  const page = await list(ref(storage, prefix), { maxResults: 12, pageToken });
  const files = await Promise.all(
    page.items.map(async (item) => {
      if (item.parent?.fullPath !== folder(uid)) throw new Error('Account changed');
      return parsePhoneAsset(uid, await getMetadata(item));
    }),
  );
  return {
    files: files.sort((a, b) => Date.parse(b.created) - Date.parse(a.created)),
    next: page.nextPageToken,
  };
}

async function checkedRef(uid: string, file: PhoneAsset) {
  if (!file.path.startsWith(folder(uid) + '/')) throw new Error('Account changed');
  const object = ref(storage, file.path);
  const found = parsePhoneAsset(uid, await getMetadata(object));
  if (found.generation !== file.generation || found.size !== file.size || found.type !== file.type)
    throw new Error('Refresh the library');
  return object;
}

export async function openPhoneAsset(uid: string, file: PhoneAsset) {
  const blob = await getBlob(await checkedRef(uid, file), file.size);
  if (blob.size !== file.size) throw new Error('Interrupted download');
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  const key = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
  if (file.path !== folder(uid) + '/' + key + file.name.slice(-4)) throw new Error('File changed');
  return blob.slice(0, blob.size, file.type);
}

export async function removePhoneAsset(uid: string, file: PhoneAsset) {
  await deleteObject(await checkedRef(uid, file));
}
