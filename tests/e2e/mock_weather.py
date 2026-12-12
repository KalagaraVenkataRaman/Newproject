# Test-only stand-in for Open-Meteo (the workspace can't reach it). Not shipped.
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
DATA = {"current": {"temperature_2m": 31.4, "relative_humidity_2m": 72, "wind_speed_10m": 9.5, "precipitation": 0, "weather_code": 2},
        "daily": {"time": ["2026-12-12","2026-12-13","2026-12-14","2026-12-15","2026-12-16"],
                  "temperature_2m_max": [32,31,30,31,33], "temperature_2m_min": [21,21,20,20,22],
                  "precipitation_sum": [0,6.2,1.1,0,0], "precipitation_probability_max": [10,70,35,5,5]}}
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        b = json.dumps(DATA).encode(); self.send_response(200); self.send_header("Content-Type","application/json"); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
HTTPServer(("127.0.0.1", 8099), H).serve_forever()
