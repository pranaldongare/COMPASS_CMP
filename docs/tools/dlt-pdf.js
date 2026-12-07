// Print docs/sms/dlt/SPARC-DLT-SMS-Templates.html to PDF (A4 landscape).
//   node docs/tools/dlt-pdf.js
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const dir = path.resolve(__dirname, '..', 'sms', 'dlt');
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(dir, 'SPARC-DLT-SMS-Templates.html'));
  await p.pdf({
    path: path.join(dir, 'SPARC-DLT-SMS-Templates.pdf'),
    format: 'A4', landscape: true, printBackground: true, displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: '<div style="font-size:8px;color:#6C7A89;width:100%;text-align:center">SPARC SMS content templates for DLT registration · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
    margin: { top: '12mm', bottom: '14mm', left: '12mm', right: '12mm' },
  });
  await b.close();
})();
