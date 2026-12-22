import {readFile} from 'node:fs/promises';
// Never publish assertion payloads/URLs. Only the known test file, line and fixed reason codes.
const raw=await readFile('android/app/build/test-results/testDebugUnitTest/TEST-io.github.kubanik21crypto.benger.WidgetResponsiveLayoutTest.xml','utf8');
if(/failures="0"/.test(raw)&&/errors="0"/.test(raw)&&/tests="1"/.test(raw)){console.log('::notice::Widget responsive rendering: 48 size/font/match scenarios passed on simulated Android 35.');}
else{const line=raw.match(/WidgetResponsiveLayoutTest\.java:(\d{1,6})/)?.[1]??'1';const reason=raw.includes('overflow is scrollable')?'scrollability':raw.includes('last information is reachable')?'scroll-end':raw.includes('scroll viewport')?'viewport':'rendering';console.log(`::error file=android/app/src/widgetRenderTest/java/io/github/kubanik21crypto/benger/WidgetResponsiveLayoutTest.java,line=${line}::Widget layout regression: ${reason}`);process.exitCode=1;}
