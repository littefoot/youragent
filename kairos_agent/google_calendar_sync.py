import json
import os
import ssl
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Dict, Any, Optional
from kairos_agent import config
from kairos_agent.calendar_manager import calendar_manager

CREDENTIALS_FILE = config.WORKSPACE_DIR / "data" / "google_credentials.json"
TOKEN_FILE = config.WORKSPACE_DIR / "data" / "google_token.json"
ICAL_FILE = config.WORKSPACE_DIR / "data" / "google_ical_url.txt"

class GoogleCalendarSync:
    def __init__(self):
        self.scopes = ['https://www.googleapis.com/auth/calendar']

    def is_configured(self) -> bool:
        return CREDENTIALS_FILE.exists() or TOKEN_FILE.exists() or ICAL_FILE.exists()

    def get_service(self):
        if not (CREDENTIALS_FILE.exists() or TOKEN_FILE.exists()):
            return None
        try:
            from google.oauth2.credentials import Credentials
            from googleapiclient.discovery import build

            if TOKEN_FILE.exists():
                creds = Credentials.from_authorized_user_file(str(TOKEN_FILE), self.scopes)
                return build('calendar', 'v3', credentials=creds)
            return None
        except Exception as e:
            print(f"[GoogleCalendarSync] Service build error: {e}")
            return None

    def sync_events_from_google(self) -> Dict[str, Any]:
        # 1. Try iCal Secret Address if configured
        if ICAL_FILE.exists():
            try:
                url = ICAL_FILE.read_text(encoding="utf-8").strip()
                if url.startswith("http"):
                    ctx = ssl._create_unverified_context()
                    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
                    with urllib.request.urlopen(req, context=ctx, timeout=12) as res:
                        ics_text = res.read().decode("utf-8", errors="ignore")
                    
                    synced = self._parse_and_save_ics(ics_text)
                    return {"status": "success", "synced_count": synced, "message": f"Synced {synced} events via Google iCal feed"}
            except Exception as e:
                err_str = str(e)
                if "404" in err_str or "Not Found" in err_str:
                    err_str = "Google 404 Not Found: You used the public URL. Google requires your 'Secret address in iCal format' (ends in /private-xxxxxxxx/basic.ics). Find it in Google Calendar Settings -> Integrate Calendar."
                print(f"[GoogleCalendarSync] iCal sync error: {e}")
                return {"status": "error", "message": err_str}

        # 2. Try Google Calendar API Service
        service = self.get_service()
        if not service:
            return {
                "status": "unconfigured",
                "synced_count": 0,
                "message": "Google Credentials not set. Please paste your Google iCal Secret URL in Setup."
            }

        try:
            now = datetime.now(timezone.utc).isoformat()
            events_result = service.events().list(
                calendarId='primary',
                timeMin=now,
                maxResults=50,
                singleEvents=True,
                orderBy='startTime'
            ).execute()
            items = events_result.get('items', [])

            synced_count = 0
            for item in items:
                ext_id = item.get('id')
                title = item.get('summary', 'Google Calendar Event')
                description = item.get('description', '')
                location = item.get('location', '')
                start = item.get('start', {}).get('dateTime') or item.get('start', {}).get('date')
                end = item.get('end', {}).get('dateTime') or item.get('end', {}).get('date')

                if start and end:
                    calendar_manager.create_event(
                        title=title,
                        start_time=start,
                        end_time=end,
                        description=description,
                        location=location,
                        category="google_calendar",
                        source="google_calendar",
                        external_id=ext_id
                    )
                    synced_count += 1

            return {"status": "success", "synced_count": synced_count}
        except Exception as e:
            return {"status": "error", "message": f"Google API error: {e}"}

    def _parse_and_save_ics(self, ics_text: str) -> int:
        count = 0
        events_raw = ics_text.split("BEGIN:VEVENT")
        for ev in events_raw[1:]:
            title = "Google Event"
            start_str = ""
            end_str = ""
            desc = ""
            loc = ""

            for line in ev.splitlines():
                line = line.strip()
                if line.startswith("SUMMARY:"):
                    title = line.replace("SUMMARY:", "").strip()
                elif line.startswith("DTSTART"):
                    start_str = line.split(":")[-1].strip()
                elif line.startswith("DTEND"):
                    end_str = line.split(":")[-1].strip()
                elif line.startswith("DESCRIPTION:"):
                    desc = line.replace("DESCRIPTION:", "").strip()
                elif line.startswith("LOCATION:"):
                    loc = line.replace("LOCATION:", "").strip()

            if start_str and len(start_str) >= 8:
                try:
                    y, m, d = start_str[:4], start_str[4:6], start_str[6:8]
                    hh = start_str[9:11] if len(start_str) >= 11 else "00"
                    mm = start_str[11:13] if len(start_str) >= 13 else "00"
                    start_iso = f"{y}-{m}-{d}T{hh}:{mm}:00Z"
                    end_iso = start_iso

                    if end_str and len(end_str) >= 8:
                        ey, em, ed = end_str[:4], end_str[4:6], end_str[6:8]
                        ehh = end_str[9:11] if len(end_str) >= 11 else "00"
                        emm = end_str[11:13] if len(end_str) >= 13 else "00"
                        end_iso = f"{ey}-{em}-{ed}T{ehh}:{emm}:00Z"

                    calendar_manager.create_event(
                        title=title,
                        start_time=start_iso,
                        end_time=end_iso,
                        description=desc,
                        location=loc,
                        category="google_calendar",
                        source="google_calendar",
                        external_id=f"ical_{start_str}_{title[:10]}"
                    )
                    count += 1
                except Exception as ex:
                    print(f"ICS parse line error: {ex}")
        return count

    def push_event_to_google(self, title: str, start_time: str, end_time: str, description: str = "", location: str = "") -> Optional[str]:
        service = self.get_service()
        if not service:
            return None

        try:
            event_body = {
                'summary': title,
                'location': location,
                'description': description,
                'start': {'dateTime': start_time},
                'end': {'dateTime': end_time},
            }
            created_event = service.events().insert(calendarId='primary', body=event_body).execute()
            return created_event.get('id')
        except Exception as e:
            print(f"[GoogleCalendarSync] Push error: {e}")
            return None

google_calendar_sync = GoogleCalendarSync()
