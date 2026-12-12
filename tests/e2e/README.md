# End-to-end browser test

Drives the real frontend + backend through: landing → protected-route redirect → register (with validation) →
dashboard → save GPS location → weather → notifications → profile (validation + save) → photo upload
(blurry photo rejected, good photo → honest "model unavailable") → crop search in Telugu → reload keeps session →
logout → wrong password → login → mobile screens. Saves screenshots in this folder.

```bash
pip install playwright && playwright install chromium
cd tests/e2e
python make_images.py
python mock_weather.py &        # stand-in for Open-Meteo so the test is offline and repeatable
# backend (fresh DB):
(cd ../../backend && rm -f agrismart.db && WEATHER_PROVIDER_URL=http://127.0.0.1:8099/v1/forecast RATE_LIMIT_AUTH=100/minute uvicorn main:app --port 8000 &)
# frontend:
(cd ../../frontend && npm run build && npx next start -p 3000 &)
python flow.py
```
