# AXIST Pro Responsive Device Roadmap

## Objective
Create dedicated user experiences for phone and tablet while keeping desktop as the full command center. The goal is not only responsive resizing, but device-native workflows.

## Device Strategy

### Phone (gawai)
- Primary intent: capture and execute quickly.
- Design principle: one-hand usage, minimal cognitive load, fewer choices per screen.
- Core surfaces:
  - Home Lite (today focus, quick capture, urgent alerts).
  - Tasks Sprint (priority queue with tap-complete flow).
  - Finance Snap (quick expense/income entry and last transactions).
  - Focus Quick (start Zen mode in one tap).

### Tablet
- Primary intent: monitor and plan in split-view style.
- Design principle: glanceable information density without desktop sidebar overload.
- Core surfaces:
  - Command Deck (metrics + activity stream + quick actions).
  - Planner Board (schedule, task timeline, and recurring routines side by side).
  - Finance + Analysis dual pane (cashflow and trends in the same view).

### Desktop/Laptop
- Keep as the complete control center with full feature depth.
- No major behavioral reduction, only consistency updates from mobile/tablet design language.

## Breakpoint Contract
- Phone: < 768px
- Tablet: 768px - 1279px
- Desktop: >= 1280px

## Proposed Architecture

### Component folders
- components/mobile/
- components/tablet/
- components/desktop/
- components/shared/

### Entry strategy
- Keep App state centralized in App.tsx.
- Use a device-aware layout switcher at render level.
- Keep business logic in shared hooks/services to avoid duplication.

### Suggested base components
- shared/QuickCaptureBar.tsx
- shared/UrgencyFeed.tsx
- mobile/MobileHomeLite.tsx
- tablet/TabletCommandDeck.tsx
- tablet/TabletPlannerBoard.tsx

## Execution Phases

### Phase 1: Foundation (1 sprint)
- Stabilize breakpoint behavior and navigation parity.
- Create shared primitives for cards, touch buttons, and empty states.
- Add analytics events for device usage paths.

### Phase 2: Phone-first Pages (1 sprint)
- Implement Home Lite and Tasks Sprint pages.
- Add sticky quick capture panel and thumb-friendly interactions.
- Optimize visual hierarchy for urgent vs informational cards.

### Phase 3: Tablet Dedicated Pages (1 sprint)
- Implement Tablet Command Deck with two-column adaptive modules.
- Implement Planner Board split layout with drag-friendly spacing.
- Add larger touch targets and short-path actions.

### Phase 4: Cross-device Quality (ongoing)
- Accessibility pass: contrast, focus order, keyboard and screen-reader checks.
- Performance pass: code splitting and reduced animation on low-end devices.
- Content polish: language consistency and microcopy tuning.

## UX Success Metrics
- Time to add task (phone) drops by at least 30%.
- Daily completion interaction rate increases by at least 20%.
- Navigation mis-tap rate on phone/tablet decreases week-over-week.
- Session depth on tablet increases (more than one module interaction per session).

## QA Checklist for Device Pages
- All core actions reachable in <= 2 taps on phone.
- No clipped UI at 320px width and common tablet widths.
- Bottom nav never obscures interactive content.
- Alarm, reminder, and quick capture flows are fully testable on phone/tablet.
- Orientation switch (portrait/landscape) keeps state and layout integrity.
