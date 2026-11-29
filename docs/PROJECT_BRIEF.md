# VoxSol — Project Brief 
- **What:** Voice-First Solana Co-Pilot & Spoken Transaction Firewall powered by ElevenLabs ElevenAgents + Solana Devnet. 
- **Core Loop:** User speaks naturally → ElevenLabs WebRTC Client Tool resolves contact/address → runs Solana `simulateTransaction()` + deterministic Risk Firewall (GREEN / YELLOW / RED) → reads back safety & fee verdict out loud → user says "Confirm" → Phantom signs locally (100% non-custodial). 
- **Stack:** Next.js 16 (App Router, TypeScript, Tailwind), `@solana/web3.js@3.2.1`, `@solana/wallet-adapter-react`, `@elevenlabs/react@1.24.0`, Vercel HTTPS deployment. 
- **Build Plan:** 
  - Increment 1: Next.js 16 fintech shell, Solana Devnet wallet adapter, Contact Book, `/api/health`, live Vercel HTTPS deploy. 
  - Increment 2: Pre-flight `simulateTransaction()`, GREEN/YELLOW/RED Risk Firewall, Jupiter quote + Helius activity proxies, Safety Card UI. 
  - Increment 3: ElevenLabs ElevenAgents WebRTC (`<ConversationProvider>`), `/api/elevenlabs-token`, 5 Client Tools, Voice Orb + text fallback. 
  - Increment 4: Live Telemetry Drawer, Multilingual English↔Spanish polish, stage-safe quick prompts. 
- **CRITICAL:** Build ONLY the Increment requested in the current prompt. Do not jump ahead. 
  