import { Locale } from './locale'

const en = {
  'app.title': 'Meeting Summaries',
  'app.history': 'History',

  'error.generic': 'Something went wrong',
  'error.tryAgain': 'Try again',
  'error.NO_AUDIO': 'No audio file provided',
  'error.TRANSCRIBE_FAILED': 'Transcription failed. Please try again.',
  'error.NO_TRANSCRIPT': 'No transcript provided',
  'error.ANALYZE_FAILED': 'Analysis failed. Please try again.',
  'error.SUMMARIZE_FAILED': 'Summarization failed. Please try again.',
  'error.RECORDING_TOO_SHORT': 'This audio is too short to transcribe reliably. Please use audio that’s at least a couple of seconds long and try again.',
  'error.DIARIZATION_FAILED': 'Speaker detection failed. Please try again.',
  'error.UNKNOWN': 'Something went wrong',

  'recorder.record': 'Record',
  'recorder.stop': 'Stop',
  'recorder.instructions': 'Press Record, then speak. When done, press Stop to transcribe and summarize.',
  'recorder.micDenied': 'Microphone access denied. Please allow microphone access and try again.',
  'recorder.participantsLabel': 'Number of participants',
  'recorder.participantsHint': '1 keeps transcription free; 2+ enables speaker detection',
  'recorder.participantsDecrease': 'Decrease participants',
  'recorder.participantsIncrease': 'Increase participants',
  'recorder.uploadDivider': 'or',
  'recorder.uploadButton': 'Upload a recording',
  'recorder.uploadReading': 'Reading file...',
  'recorder.uploadHint': 'MP3, WAV, M4A, WebM, and more',
  'recorder.uploadError': "Couldn't read that audio file. Please try a different file.",

  'processing.transcribing': 'Transcribing audio...',
  'processing.analyzing': 'Understanding meeting...',
  'processing.summarizing': 'Summarizing with Claude...',
  'processing.done': 'Done',

  'analysis.detectedLabel': 'We identified',
  'analysis.prompt': 'What would you like to get from this meeting?',
  'analysis.default': '(default)',
  'analysis.continue': 'Continue',
  'analysis.back': 'Back',
  'analysis.meetingManagementLabel': 'Meeting management feedback',
  'analysis.meetingManagementDescription': 'Suggestions for the facilitator on how the meeting was run — speaking balance, facilitation style, and what to improve next time',
  'analysis.communicationFeedbackLabel': 'Feedback on this talk',
  'analysis.communicationFeedbackDescription': 'Suggestions on clarity, unclear or unfinished points, and ways to strengthen the content',

  'summary.save': 'Save',
  'summary.saved': 'Saved',
  'summary.savedCheck': 'Saved ✓',
  'summary.copy': 'Copy',
  'summary.copied': 'Copied ✓',
  'summary.share': 'Share',
  'summary.email': 'Email',
  'summary.newRecording': 'New recording',

  'history.back': 'Back',
  'history.empty': 'No saved meetings yet.',
  'history.deleteAria': 'Delete',

  'meeting.titleFallback': 'Meeting',
} as const

type DictionaryShape = Record<keyof typeof en, string>

const he: DictionaryShape = {
  'app.title': 'סיכומי פגישות',
  'app.history': 'היסטוריה',

  'error.generic': 'משהו השתבש',
  'error.tryAgain': 'נסה שוב',
  'error.NO_AUDIO': 'לא סופק קובץ אודיו',
  'error.TRANSCRIBE_FAILED': 'התמלול נכשל. נסה שוב.',
  'error.NO_TRANSCRIPT': 'לא סופק תמלול',
  'error.ANALYZE_FAILED': 'הניתוח נכשל. נסה שוב.',
  'error.SUMMARIZE_FAILED': 'הסיכום נכשל. נסה שוב.',
  'error.RECORDING_TOO_SHORT': 'האודיו קצר מדי לתמלול אמין. השתמש באודיו שאורכו לפחות כמה שניות ונסה שוב.',
  'error.DIARIZATION_FAILED': 'זיהוי הדוברים נכשל. נסה שוב.',
  'error.UNKNOWN': 'משהו השתבש',

  'recorder.record': 'הקלטה',
  'recorder.stop': 'עצור',
  'recorder.instructions': 'לחץ על הקלטה ואז דבר. כשתסיים, לחץ על עצור כדי לתמלל ולסכם.',
  'recorder.micDenied': 'הגישה למיקרופון נדחתה. אנא אפשר גישה למיקרופון ונסה שוב.',
  'recorder.participantsLabel': 'מספר משתתפים',
  'recorder.participantsHint': '1 משתתף שומר על תמלול חינמי; 2 ומעלה מפעיל זיהוי דוברים',
  'recorder.participantsDecrease': 'הפחת משתתפים',
  'recorder.participantsIncrease': 'הוסף משתתפים',
  'recorder.uploadDivider': 'או',
  'recorder.uploadButton': 'העלה הקלטה',
  'recorder.uploadReading': 'קורא קובץ...',
  'recorder.uploadHint': 'MP3, WAV, M4A, WebM ועוד',
  'recorder.uploadError': 'לא ניתן היה לקרוא את קובץ האודיו. נסה קובץ אחר.',

  'processing.transcribing': 'מתמלל אודיו...',
  'processing.analyzing': 'מבין את הפגישה...',
  'processing.summarizing': 'מסכם עם Claude...',
  'processing.done': 'בוצע',

  'analysis.detectedLabel': 'זיהינו',
  'analysis.prompt': 'מה תרצה לקבל מהפגישה הזו?',
  'analysis.default': '(ברירת מחדל)',
  'analysis.continue': 'המשך',
  'analysis.back': 'חזרה',
  'analysis.meetingManagementLabel': 'משוב על ניהול הפגישה',
  'analysis.meetingManagementDescription': 'הצעות למנחה הפגישה על האופן שבו היא נוהלה — איזון בזמני דיבור, סגנון הנחיה, ומה כדאי לשפר בפעם הבאה',
  'analysis.communicationFeedbackLabel': 'משוב על השיחה',
  'analysis.communicationFeedbackDescription': 'הצעות לבהירות, נקודות שלא היו ברורות או לא הושלמו, ורעיונות לחיזוק התוכן',

  'summary.save': 'שמור',
  'summary.saved': 'נשמר',
  'summary.savedCheck': 'נשמר ✓',
  'summary.copy': 'העתק',
  'summary.copied': 'הועתק ✓',
  'summary.share': 'שתף',
  'summary.email': 'אימייל',
  'summary.newRecording': 'הקלטה חדשה',

  'history.back': 'חזרה',
  'history.empty': 'עדיין אין פגישות שמורות.',
  'history.deleteAria': 'מחק',

  'meeting.titleFallback': 'פגישה',
}

export const dictionaries: Record<Locale, DictionaryShape> = { en, he }

export type TranslationKey = keyof DictionaryShape

export function translate(locale: Locale, key: TranslationKey): string {
  return dictionaries[locale][key]
}
