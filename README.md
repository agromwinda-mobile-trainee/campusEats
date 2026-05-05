# CampusEats Mobile (Expo + TypeScript)

Application mobile style TikTok pour la decouverte food etudiante.

## Installation

1. Copier l'environnement:
   - `cp .env.example .env`
2. Installer:
   - `npm install`
3. Lancer:
   - `npm run start`

## Stack

- Expo + React Native + TypeScript strict
- React Navigation (Stack + Tabs)
- Zustand (etat session et bootstrap auth)
- TanStack Query (cache serveur + cursor pagination)
- Axios (interceptors JWT + refresh/retry)
- React Hook Form + Zod (validation)
- Expo AV, Image Picker, Location, Secure Store

## Structure

- `src/app`: navigation, providers
- `src/features/auth`: login/register + store session
- `src/features/feed`: for-you, trending, nearby
- `src/features/videos`: service/videos screens
- `src/features/interactions`: like/comment
- `src/features/reviews`: liste + creation
- `src/features/profile`: profil + logout
- `src/shared`: api client, config, ui, types, utils

## Smoke Test Manuel

Voir `SMOKE_TEST_CHECKLIST.md`.
# campusEats
# campusEats
# campusEats
# campusEats
