import { readdirSync } from 'node:fs';
// Jawna lista publikacji: bez serwera, testów, fixture, .git i konfiguracji.
export const PUBLIC_ASSETS = [
  'sync-center-ui.js','sync-center-runtime.js','sync-center-model.js','sync-center-coordinator.js','sync-history.js','vendor/sync-icons/journal-text.svg','vendor/sync-icons/calendar-week.svg','vendor/sync-icons/activity.svg','vendor/sync-icons/cloud-arrow-up.svg','vendor/sync-icons/arrow-repeat.svg','vendor/sync-icons/exclamation-triangle.svg','vendor/sync-icons/LICENSE.txt',
  'training-plan-auto-policy.js','training-sheets-auto.js','training-sheets-contract.js','training-sheets.js','training-sheets-ui.js','training-plan-ui.js','training-plan-format.js','training-plan-schema.js','training-plan-state.js','viewport-diagnostics.js','recipe-sheets-contract.js','recipe-sheets-import.js','recipe-sheets-ui.js','recipe-import-format.js','recipe-file-import.js','recipe-file-import-ui.js',
  'sync-export.js','sync-export-ui.js','sheets-mapper.js','sheets-reconcile.js','sheets-plan-ui.js','google-auth-recovery.js','google-connection-ui.js','google-auth.js','google-auth-ui.js','google-sheets.js','google-sheets-ui.js','sheets-auto.js',
  'recipe-ocr-regions.js','recipe-ocr-crop.js',
  'chart-model.js','charts.js',
  'recipe-ocr.js','recipe-ocr-engine.js','recipe-ocr-ui.js',
  'arena-motion.js','arena-shot.json','basketball-match.js','widget-model.js','widget-ui.js','reminder-preferences.js','routine-reminders.js','routine-reminders-ui.js','recipe-execution-ui.js','recipe-execution.js','recipe-plan-2026-data.js','recipe-plan-import.js','training-november-2026.js','training-reminders-ui.js','training-reminders.js',
  'native-platform.js','native-speech.js','native-off-http.js','product-providers/off-search-native.js',
  'product-scan-ui.js','manual-meal.js','manual-meal-ui.js','diary-quantity.js',
  'product-providers/off-search-query.js','product-providers/off-search-bridge.js',
  'normalize-text.js','product-matching.js','product-query.js','product-vocabulary.js',
  'recipe-editor.js','recipe-ingredient-picker.js',
  'barcode-test-lab.html','catalog-diagnostics.html','pwa-diagnostics.html','stage6-diagnostics.js',
  'portion-diagnostics.html','portion-test-lab.html','portion-diagnostics.js','recipe-test-lab.html','recipe-diagnostics.html','recipe-diagnostics.js','app-version.js','exercise-guides.js','exercise-visuals.js','exercise-guide-ui.js','settings.js','product-polish-ui.js','navigation.js','diary-history.js','recipe-id.js','recipe-model.js','recipe-nutrition.js','recipe-repository.js','recipe-understanding.js','recipe-session.js','recipe-ui.js','recipe-resolver.js','recipe-portion-resolver.js','recipe-proposal-ui.js','recipe-diary-ui.js','diary-entry.js','storage-health.js','recipe-diary-test-lab.html','recipe-diary-test-lab.js','backup.js','backup-ui.js','portion-model.js','portion-resolver.js','portion-references.js','portion-repository.js','portion-settings-ui.js','product-providers/usda-portions.js','product-providers/source-portions.js',
  'service-worker.js','sw-assets.js','pwa.js','progress.js','progress-ui.js','goals.js','dashboard.js','dashboard-ui.js','training-calendar.js','training-calendar-ui.js','training-library.js','training-model.js','training-repository.js','training-ui.js','training-voice.js','barcode-scanner.js','barcode-utils.js','custom-product-ui.js',
  'icons/icon-192.png','icons/icon-512.png','vendor/zxing/zxing-browser-0.2.1.min.js',
  'vendor/zxing/LICENSE-browser.txt','vendor/zxing/LICENSE-library.txt','vendor/zxing/LICENSE-ts-custom-error.txt',
  'product-providers/usda.js','product-providers/custom.js',
  ...readdirSync(new URL('../data/usda/',import.meta.url)).filter(file=>/^(?:index|metadata|chunk-\d{4}|portion-index|portion-\d{4})\.json$/.test(file)).sort().map(file=>'data/usda/'+file),
  'index.html', 'style.css', 'meal-plan-contract.js','meal-plan.js','meal-plan-import.js','meal-plan-ui.js','sync-intents.js','sync-intent-proof.js','sync-change-summary.js','diary-origins.js','daily-shell.js','more-shell.js','app.js', 'app-storage.js', 'nutrition.js',
  'manifest.webmanifest', 'product-model.js', 'product-errors.js', 'product-cache.js',
  'product-repository.js', 'product-search-ui.js', 'legacy-product-references.js',
  'product-providers/open-food-facts.js', 'product-providers/off-http.js', 'product-providers/off-search.js',
  'speech-diagnostics.html', 'speech-diagnostics.js', 'speech-recognition.js', 'polish-numbers.js', 'meal-understanding.js', 'meal-proposal-ui.js', 'voice-entry.js',
  'transcript-normalizer.js','food-tokenizer.js','food-segmentation.js','food-language.js','product-variants.js','analysis-history.js','voice-corpus.js','voice-test-lab.html','voice-test-lab.js',
  'food-query.js', 'product-resolver.js', 'meal-resolution.js', 'off-diagnostics.html', 'off-diagnostics.js', 'off-search-diagnostics.js',
];

// Development diagnostics stay in the repository and test fixtures, never in a release.
const DEVELOPMENT_ASSETS=new Set(['barcode-test-lab.html','catalog-diagnostics.html','pwa-diagnostics.html','stage6-diagnostics.js','portion-diagnostics.html','portion-test-lab.html','portion-diagnostics.js','recipe-test-lab.html','recipe-diagnostics.html','recipe-diagnostics.js','recipe-diary-test-lab.html','recipe-diary-test-lab.js','speech-diagnostics.html','speech-diagnostics.js','voice-corpus.js','voice-test-lab.html','voice-test-lab.js','off-diagnostics.html','off-diagnostics.js','off-search-diagnostics.js']);
export const PRODUCTION_ASSETS=PUBLIC_ASSETS.filter(file=>!DEVELOPMENT_ASSETS.has(file));
