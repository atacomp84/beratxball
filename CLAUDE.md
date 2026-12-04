# Tuğla Kırma DX — çalışma notları (Claude Code için)

- **Ne:** DX-Ball esintili, klavye ve ok tuşlarıyla oynanan tuğla kırma oyunu. PWA olarak kurulabilir.
- **Teknik:** React 19, TypeScript, Vite 8, Tailwind 4 (`@tailwindcss/vite`), `vite-plugin-pwa` (`registerType: 'autoUpdate'`), `motion`, `lucide-react`.
- **Yapı:**
  - `src/game/engine.ts` — oyun motoru (`BrickBreakerEngine`, saha 840×600)
  - `src/game/levels.ts` — bölümler (`LEVELS`, `buildLevelBricks`)
  - `src/game/types.ts` — tuğla türleri (standard, armored, heavy, explosive), güçlendirmeler, HUD
  - `src/game/audio.ts` — sesler (`arcadeAudio`)
  - `src/App.tsx` — arayüz ve HUD; `src/components/PWAInstallUI.tsx` + `src/hooks/usePWAInstall.ts` — kurulum istemi
- **Komutlar:** `npm run dev` (port 3000), `npm run build`, `npm run lint` (`tsc --noEmit`). Depoda `bun.lock` var.
- **Veri:** `localStorage` → `tugla_kirma_dx_high_score`, `tugla_dx_ios_guide_dismissed`.
- **AI Studio kalıntıları:** `@google/genai`, `express`, `dotenv` bağımlılıklarda ve `.env.example`'da `GEMINI_API_KEY` var, ama `src/` içinde Gemini çağrısı yok. `package.json` adı hâlâ `react-example`.
- **Dil:** Kullanıcıyla Türkçe konuş; arayüz Türkçe.
