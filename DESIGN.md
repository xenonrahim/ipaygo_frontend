# Frontend UI & Design Guidelines

Always follow these layout, density, and responsiveness standards across every page in `frontend/`:

## 1. KPI / Summary Strip
- Use a **single compact horizontal strip** (`Card` with `mb-3 grid grid-cols-2 divide-y divide-line-soft sm:grid-cols-4 sm:divide-x sm:divide-y-0`) rather than 4 tall, spaced-out `StatCard` tiles (`gap-4 mb-6`), so the primary table/content starts above the fold.
- Each cell uses `min-w-0 px-3.5 py-2.5`, a `h-5 w-5` tinted icon badge, `text-[11.5px]` label, `tnum text-[17px] font-semibold` value, and `text-[11px]` hint.

## 2. Filter & Toolbar Rows
- Keep filter bars compact (`px-4 py-3`, `gap-2`) and balanced:
  - Status/role segmented tabs on the left (`bg-sunken p-1 rounded-lg`).
  - Keep selects and search aligned without leaving orphan inputs on a second row.
  - On mobile (`<640px`), filter controls stack cleanly in a `grid-cols-2` or full-width layout (`w-full sm:w-[130px]`).

## 3. Tables & Responsiveness
- Wrap every `<table>` in `overflow-x-auto` (only use `xl:overflow-visible` or `lg:overflow-visible` when the table actually fits within that breakpoint with the sidebar open!).
- Use compact cell padding (`px-4 py-2.5` on outer cells, `px-3 py-2.5` on inner cells) and avoid overly wide `min-w-[960px]` when `min-w-[700px] lg:min-w-0` fits cleanly on `1024px+`.
- Numeric columns (`Balance`, `Held`, `Volume`, `Amount`) must use `tnum text-right whitespace-nowrap`.
- `AppShell` keeps `min-w-0` on `flex-col`, `main`, and the `max-w-[1280px]` container with `overflow-x-clip` on the root wrapper so wide tables never stretch the viewport.

## 4. Navigation & Sidebar
- Desktop sidebar (`260px` expanded, `72px` collapsed) has its **Collapse** button in the top brand header (`!rail`) and an **Expand** button below the brand icon (`rail`) + in the `Topbar` (`collapsed`).
- Mobile (`<lg`) uses a slide-over drawer with a close (`X`) button in the sidebar header and a hamburger trigger in `Topbar`.
