import {readFile} from 'node:fs/promises';
import {safeBuildDiagnostic} from './safe-build-diagnostic.mjs';
// Never publish assertion payloads/URLs. Only known test paths, lines and fixed reason codes.
let raw;
try{raw=await readFile('android/app/build/test-results/testDebugUnitTest/TEST-io.github.kubanik21crypto.benger.WidgetResponsiveLayoutTest.xml','utf8');}
catch{const log=await readFile(process.argv[2],'utf8');const line=log.match(/WidgetResponsiveLayoutTest\.java:(\d{1,6})/)?.[1]??'1';const codes=safeBuildDiagnostic(log).categories;if(log.includes('No tests found for given includes'))codes.push('render-test-not-discovered');console.log(`::error file=android/app/src/widgetRenderTest/java/io/github/kubanik21crypto/benger/WidgetResponsiveLayoutTest.java,line=${line}::Widget test setup failed: ${codes.join(',')}`);process.exit(1);}
if(/failures="0"/.test(raw)&&/errors="0"/.test(raw)&&/tests="1"/.test(raw)){console.log('::notice::Widget responsive rendering: 96 size/font/match/label scenarios passed on simulated Android 35.');}
else{const line=raw.match(/WidgetResponsiveLayoutTest\.java:(\d{1,6})/)?.[1]??'1';const reason=raw.includes('overflow is scrollable')?'scrollability':raw.includes('last information is reachable')?'scroll-end':raw.includes('scroll viewport')?'viewport':'rendering';console.log(`::error file=android/app/src/widgetRenderTest/java/io/github/kubanik21crypto/benger/WidgetResponsiveLayoutTest.java,line=${line}::Widget layout regression: ${reason}`);process.exitCode=1;}
