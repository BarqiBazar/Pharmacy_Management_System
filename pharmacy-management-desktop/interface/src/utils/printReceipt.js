export const printReceipt = () => {
    const printContent = document.getElementById('recipt-content');
    if (printContent) {
        const printWindow = window.open('', '_blank');
        const currentStylesheets = Array.from(
            document.querySelectorAll('link[rel="stylesheet"], style')
        ).map((style) => style.outerHTML);

        printWindow.document.open();
        printWindow.document.write(`
        <html>
          <head>
            <title>Receipt</title>
            ${currentStylesheets.join('\n')}
            <style>
              body {
                margin: 0;
                padding: 0;
                font-family: 'Inter', sans-serif;
              }
            </style>
          </head>
          <body class="p-8">
            ${printContent.innerHTML}
          </body>
        </html>
      `);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
        printWindow.close();
    }
};