# Smoke Test Checklist

## Auth
- [ ] Register (`POST /api/auth/register`) fonctionne et stocke `access/refresh`
- [ ] Login (`POST /api/auth/login`) fonctionne apres relaunch app
- [ ] Token expire -> refresh automatique ou logout force si echec

## Feed Videos
- [ ] Feed For You charge `GET /api/videos`
- [ ] Infinite scroll lit `next` cursor
- [ ] Pull-to-refresh recharge la premiere page
- [ ] Video detail charge `GET /api/videos/{id}`
- [ ] Like `POST /api/videos/{id}/like`
- [ ] Comment `POST /api/videos/{id}/comment`

## Nearby
- [ ] Permission location demandee
- [ ] Nearby feed appelle `GET /api/videos/nearby?lat=...&lng=...&radius_km=...`

## Create Video
- [ ] Upload multipart `POST /api/videos` avec fichier + caption + coords

## Reviews
- [ ] Liste reviews via `GET /api/reviews`
- [ ] Creation review multipart via `POST /api/reviews`

## Session / Security
- [ ] Tokens uniquement en SecureStore
- [ ] Logout nettoie SecureStore et protege routes privees
