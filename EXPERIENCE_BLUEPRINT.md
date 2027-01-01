# Experience Blueprint: The Signal-Focused Creator

> **Historical reference.** For current release status and priorities, use the [Bravlo handoff](PROJECT_STATE.md). Earlier instructions and proposals are preserved for context.

**Status:** Finalized | **Target Phase:** Week 6+ (Experience Elevation)

## 🎯 Core Philosophy

**"Reduce noise to amplify signal."**
The transition from a "Management Tool" (SaaS noise) to a "Creator's Cockpit" (Intuitive Intelligence).

## 🎨 The Hybrid Model: Zen Master + High-Performance Engine

### A. The Zen Master (The Interface)

- **Objective:** Emotional clarity and cognitive ease.
- **Key Feature: "Focus Mode"** — A state where the UI fades non-essential elements, centering the user on the "One Lever" for the day.
- **Visuals:** Breathing gradients, generous negative space, and motion that guides the eye rather than distracting it.

### B. The High-Performance Engine (The Intelligence)

- **Objective:** Quantified optimism and actionable telemetry.
- **Key Feature: "The One Lever"** — A backend logic layer that analyzes channel data to identify the single most impactful action the user can take _right now_.
- **Telemetry:** A "Momentum Bar" predicting the impact of completed tasks (e.g., "Completion likely to increase reach by 12%").

## 🚀 The Signature Moments

### 1. The "Signal Scanner" (Landing Page)

An interactive hero element that simulates a channel scan, revealing one specific, non-obvious insight (a "Signal") to prove the product's value before sign-up.

### 2. The "Signal-Driven Dashboard" (Authenticated)

Replacing the "Grid of Cards" with a focus-driven flow.

- **Signal $
  ightarrow$ Action $
  ightarrow$ Impact.**
- User doesn't see a to-do list; they see a path of least resistance to growth.

## 🛠️ Technical Requirements (Week 5 Foundation)

- **Zustand `focusSlice`**: Tracks the active signal and manages the UI's "Zen" state.
- **TanStack Router Deep-links**: Every "Signal" gets a unique URL for sharing and bookmarking.
- **Telemetry Service**: Maps raw Firestore data into high-level "Signals."
