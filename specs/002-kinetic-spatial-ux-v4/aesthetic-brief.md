# Chief Architect Aesthetic & Cognitive-Simplicity Brief (`002-kinetic-spatial-ux-v4`)

> **Author**: Chief Architect & Design Director (Antigravity)\
> **Executor**: OpenAI Codex (`gpt-6.2-astra`, `reasoning_effort = "ultra"`, `--search` enabled)\
> **Workflow Mandate**: Full SpecKit lifecycle (`design.md` → `research.md` → `spec.md` → `plan.md` → `tasks.md` → phased implementation & verification)

---

## 1. Executive Diagnosis of Current Pain Points

1. **Oversized, Ugly Theme Switcher & Double Header Chrome (`app/page.tsx`, `app/globals.css`)**:
   - Currently `.hub-header` (`84px`) + `.hub-style-bar` (`56px`) consume `140px` of vertical space at the top of the viewport, and in `classic` theme an additional `252px` fixed left `.hub-sidebar` squeezes the main canvas and duplicates navigation.
   - **Requirement**: Delete the separate `.hub-style-bar` row completely. Consolidate navigation, `Cmd+K` spotlight search trigger, connection status dot, and a ** jewel-like 34px animated segmented theme pill** into **one single `60px` floating/sticky glass top bar** across `classic`, `night-harbor`, and `kinetic` (and a matching floating compact pill in `cozy`).
2. **Loss of Distinct 4-Theme Identity & Missing Three.js / Choreographed Motion**:
   - Currently `classic`, `night-harbor`, and `kinetic` render the exact same static `.hub-spatial-hero` box, `night-harbor` lacks WebGL atmosphere, and transitions feel flat and abrupt.
   - **Requirement**: Every theme MUST feel like a crafted, living spatial environment powered by **Next.js + Three.js (`three` 0.186) + GPU-composited spring CSS choreography**:
     - **`classic` (澄明手札 · Daylight Editorial & Subtle Refractive Geometry)**: Crisp daylight paper (`#F7F9FC` / `#FFFFFF`), ultra-sharp 1px hairlines (`rgba(15,23,42,0.08)`), subtle Three.js refractive crystal/grid light field in the hero background, snappy spring hover elevation (`cubic-bezier(0.22, 1, 0.36, 1)`), and zero sidebar clutter on desktop.
     - **`night-harbor` (夜航港湾 · Three.js Bioluminescent Sea & Starlight Shader)**: Deep obsidian-teal (`#091113`), `/assets/hub/night-harbor.webp` depth-blended with a real **Three.js WebGL interactive ambient scene** (gentle water wave caustics/sparkles, drifting lantern/starlight particles with pointer parallax, warm `#DFFD56` & `#38BDF8` rim-lit dark glass cards).
     - **`kinetic` (脉冲轨道 · Three.js Physical Gyroscope & Magnetic Choreography)**: Upgraded Three.js metallic/iridescent orbital sculpture (`KineticBackdrop`) + magnetic card micro-tilt + staggered entrance choreography (`--stagger-index`) + luminous indigo/violet/cyan accents.
     - **`cozy` (暖居海岛 · Interactive WebGL Island + Effortless Floating Dock)**: Keep 100% of `cozy-scene.ts` & `cozy-room-art.ts` polygon raycasting (`tests/cozy-art-scene.test.mjs`), while redesigning the HUD overlay (`CozyBaseScene.module.css`) into a delicate, warm-parchment floating capsule dock + instant quick-launch bar so users never get lost.
3. **Duplicate Homepage App Grids & Cognitive Overload**:
   - Currently `app/page.tsx` renders the 6 workbenches + Game Hall inside `.hub-spatial-hero`, then renders `WorkspaceCalendar`, and then renders the **exact same apps a second time** inside `#hub-catalog`!
   - **Requirement**: Eliminate duplicate app listings! Unify `.hub-spatial-hero` and `#hub-catalog` into **ONE cohesive, searchable, category-filterable Spatial Bento Launchpad** (`id="hub-catalog"` preserved for `/` focus & `exploreCatalog`), paired with a **Cmd+K / `/` Command Palette** (using the already-installed `cmdk` package!) and a **cleaner, calmer `WorkspaceCalendar`** (progressive disclosure: Today's focus & 1-click quick-add front and center; secondary metrics/history tucked cleanly without 12 competing badges).
4. **Sub-Workbenches Feel Dense, Stiff, and Hard to Scan**:
   - Users shouldn't need to read a manual to use any app. Every sub-workbench must follow **Zero-Cognitive-Load UX**:
     - **One obvious primary action** per view.
     - **Progressive disclosure**: Hide secondary metadata/advanced options behind clean drawers, popovers, or expandable sections until needed.
     - **Fluid motion**: Smooth tab indicator glides, staggered list/card transitions (`transform` + `opacity` only, 180ms–280ms `cubic-bezier(0.22, 1, 0.36, 1)`), skeleton/shimmer loading states instead of jarring text jumps, and interactive animated canvases in `Agent 架构实验室`, `SpecKit 研发工作台`, and `AI 小说工坊`.

---

## 2. Concrete Aesthetic & Motion Specifications (Must Be Enforced in `design.md` & Code)

### 2.1 Layout & Spatial Rhythm
- **Top Bar Height**: `60px` (`padding: 0 clamp(16px, 3vw, 36px)`), sticky `top: 0`, `backdrop-filter: blur(20px) saturate(160%)`.
- **Theme Switcher Component**:
  - Compact segmented capsule: height `34px`, padding `3px`, border-radius `999px`.
  - Contains 4 compact buttons (`经典`, `夜航`, `轨道`, `暖居` — each `height: 28px`, `padding: 0 11px`, `font-size: 14px`, `gap: 5px`, `14px` icon).
  - Active state uses a smooth sliding pill thumb (`transform: translateX(...)` with `240ms cubic-bezier(0.22, 1, 0.36, 1)`) + subtle glow matching `--hub-accent`.
  - Never occupies its own full-width row on desktop! On narrow mobile (`< 640px`), collapses gracefully into a compact icon-segmented pill or quick popover without wrapping awkwardly.
- **Container Max-Width & Grid**:
  - Hub content max-width: `1380px` (tighter, more focused eye-tracking than `1544px`), centered, `gap: 16px`–`20px`.
  - Card radii: `18px` outer Bento cards, `12px` inner controls, `8px` inputs/buttons.
  - Hairline borders: `1px solid color-mix(in srgb, var(--hub-text) 8%, transparent)` in light themes; `1px solid rgba(255, 255, 255, 0.1)` with subtle top-edge specular highlight (`inset 0 1px 0 rgba(255, 255, 255, 0.08)`) in dark themes.

### 2.2 Typography & Copy Discipline (Mandatory `AGENTS.md` Rules)
- **Body copy (Chinese)**: `>= 16px`, `line-height: 1.65`.
- **Supporting / metadata / pill / button copy**: `>= 14px` (**NEVER** use `10px`, `11px`, `12px`, or `13px` anywhere in CSS!).
- **Zero Decorative Small Copy**: No slogan subtitles, no English uppercase kickers (`STAGE 01`, `MODULE 01`, `Signals & Discovery` etc. — replace decorative English kickers with direct, scannable Chinese headings/controls!), no duplicate category eyebrows. Preserve real functional instructions, live status, errors, and data limits.

### 2.3 Motion & Three.js Engineering Rules
- **Spring Curve**: `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)` and `--ease-spring: cubic-bezier(0.22, 1, 0.36, 1)`.
- **Three.js Lifecycle**:
  - Dynamic `import('three')` so initial HTML/TTI stays fast.
  - Cap `devicePixelRatio` at `Math.min(window.devicePixelRatio, 1.5)` (`1.25` on mobile).
  - Pause `requestAnimationFrame` immediately when `document.hidden`, when `open` (a sub-module iframe is active), or when `prefers-reduced-motion: reduce` / user motion toggle is off.
  - Handle `webglcontextlost` / `webglcontextrestored` and dispose all geometries, materials, textures, and renderers on unmount.

---

## 3. Hard Architecture & Test Invariants (Never Break These)

1. **`tests/hub-theme.test.mjs` AST Extraction**:
   - `app/page.tsx` MUST keep `export default function Hub()` with the 8 named inner `function` declarations: `navigateTo`, `changeTheme`, `persist`, `loadPreferences`, `rememberCozyRoom`, `exploreCatalog`, `toggleModuleTools`, `closeModuleTools`. Do NOT convert them to `const fn = ...` or rename them!
2. **`tests/cozy-art-scene.test.mjs`**:
   - `lib/hub/catalog.ts` `modules` array MUST retain all 17 entries matching `lib/hub/cozy-room-art.ts` hotspots.
3. **Storage, Auth & Navigation Boundaries**:
   - Preserve `/api/hub/*`, `/api/games/*`, `/api/campus/*`, `/api/m/*`, CAS `expectedRevision`, `X-Hub-User-Id` mismatch checks, `flushHubModule()`, `HubBeforeLeave` / `HubCancelLeave`, and `novel-studio` `postMessage` (`hub:open-menu` / `hub:return`).
4. **Verification Gate**:
   - `Remove-Item -Recurse -Force .next/types -ErrorAction SilentlyContinue`
   - `pnpm exec tsc --noEmit --pretty false`
   - `node --experimental-strip-types --test tests/hub-theme.test.mjs tests/module-navigation.test.mjs tests/storage-bridge.test.mjs tests/cozy-art-scene.test.mjs lib/hub/server.test.mjs tests/workspace-calendar.test.mjs tests/games-api.test.mjs`
   - `pnpm build:vercel`
