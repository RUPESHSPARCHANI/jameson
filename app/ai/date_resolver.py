import re
from datetime import datetime, timedelta, time
from typing import Optional, Tuple
from zoneinfo import ZoneInfo
import dateparser
from dateparser.search import search_dates

# Hindi / Hinglish relative day mappings
HINGLISH_MAPPINGS = {
    "aaj": "today",
    "kal": "tomorrow",
    "parso": "day after tomorrow",
    "sham": "evening 6pm",
    "shaam": "evening 6pm",
    "subah": "morning 9am",
    "dopahar": "afternoon 2pm",
    "raat": "night 9pm"
}

def preprocess_hinglish_dates(text: str) -> str:
    """Map common Hinglish temporal words to English for dateparser."""
    lower = text.lower()
    for h_word, eng_equiv in HINGLISH_MAPPINGS.items():
        lower = re.sub(rf"\b{h_word}\b", eng_equiv, lower)
    return lower

def resolve_relative_date(
    text: str,
    now: datetime,
    user_tz_str: str = "Asia/Kolkata"
) -> Tuple[Optional[datetime], bool, Optional[str]]:
    """
    Deterministic cross-check for relative and explicit dates (PDF Section 9.4).
    Returns (resolved_datetime, is_all_day, ambiguity_note).
    """
    try:
        tz = ZoneInfo(user_tz_str)
    except Exception:
        tz = ZoneInfo("UTC")

    if now.tzinfo is None:
        now = now.replace(tzinfo=tz)

    clean_text = preprocess_hinglish_dates(text)

    # Dateparser settings
    settings = {
        "RELATIVE_BASE": now.replace(tzinfo=None),
        "PREFER_DATES_FROM": "future",
        "TIMEZONE": user_tz_str,
        "RETURN_AS_TIMEZONE_AWARE": False,
        "DATE_ORDER": "DMY"  # Standard default for India / UK (Section 12)
    }

    # Try search_dates first to locate temporal expression within sentence
    found_dates = search_dates(clean_text, settings=settings)
    parsed = None
    if found_dates:
        # Pick the most specific or last temporal mention
        _, parsed = found_dates[-1]
    
    if not parsed:
        parsed = dateparser.parse(clean_text, settings=settings)

    if not parsed:
        return None, False, "Could not deterministically parse date"

    # Attach timezone
    parsed_tz = parsed.replace(tzinfo=tz)

    # If parsed date is in the past by more than 1 day, and year wasn't specified, roll forward 1 year
    if parsed_tz < (now - timedelta(days=1)):
        try:
            parsed_tz = parsed_tz.replace(year=parsed_tz.year + 1)
        except ValueError:
            pass

    # Check if time was specified
    # If the time is 00:00:00 and the original text didn't mention midnight/00:00/am/pm, it's likely an all-day date
    has_time_cue = bool(re.search(r"\b(?:\d{1,2}(?::\d{2})?\s*(?:am|pm)|eod|cob|evening|morning|night|\d{1,2}:\d{2})\b", text, re.IGNORECASE))
    all_day = not has_time_cue

    if all_day:
        # Default EOD (18:00) per section 9.4
        parsed_tz = parsed_tz.replace(hour=18, minute=0, second=0)

    return parsed_tz, all_day, None

def cross_check_extracted_date(
    llm_date_str: Optional[str],
    source_quote: str,
    now: datetime,
    user_tz_str: str = "Asia/Kolkata"
) -> Tuple[Optional[datetime], float, list[str]]:
    """
    Cross-checks LLM's resolved date with deterministic date parser.
    Returns (final_due_datetime, confidence_adjustment, list_of_ambiguities).
    """
    ambiguities = []
    confidence_factor = 1.0

    if not llm_date_str:
        # Try fallback deterministic resolution from quote
        det_date, all_day, note = resolve_relative_date(source_quote, now, user_tz_str)
        if det_date:
            ambiguities.append("Date resolved via deterministic parser (LLM missed date)")
            return det_date, 0.80, ambiguities
        return None, 0.5, ["No valid date found"]

    try:
        # Parse LLM date string
        llm_dt = datetime.fromisoformat(llm_date_str)
    except Exception:
        ambiguities.append(f"Invalid ISO datetime from LLM: {llm_date_str}")
        return None, 0.4, ambiguities

    # Deterministic cross-check
    det_date, _, _ = resolve_relative_date(source_quote, now, user_tz_str)
    if det_date:
        # Normalize comparison to timestamps
        diff_hours = abs((llm_dt.replace(tzinfo=None) - det_date.replace(tzinfo=None)).total_seconds()) / 3600.0
        if diff_hours > 36.0:  # Divergence of more than 1.5 days
            ambiguities.append(f"Date discrepancy: model chose {llm_dt.strftime('%Y-%m-%d')} while rule parsed {det_date.strftime('%Y-%m-%d')}")
            confidence_factor = 0.70

    return llm_dt, confidence_factor, ambiguities
