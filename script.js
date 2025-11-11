(function () {
    const form = document.getElementById('accidentForm');
    const imagesInput = document.getElementById('images');
    const thumbs = document.getElementById('thumbnails');
    const status = document.getElementById('status');
    const resetBtn = document.getElementById('resetBtn');
    const fileArea = document.getElementById('fileArea');

    const MAX_FILES = 8;

    function clearThumbs() {
        thumbs.innerHTML = '';
    }

    function showThumbnails(files) {
        clearThumbs();
        const list = Array.from(files).slice(0, MAX_FILES);
        list.forEach((file) => {
            if (!file.type.startsWith('image/')) return;
            const reader = new FileReader();
            const wrap = document.createElement('div');
            wrap.className = 'thumb';
            reader.onload = (e) => {
                const img = document.createElement('img');
                img.src = e.target.result;
                img.alt = file.name;
                wrap.appendChild(img);
            };
            reader.readAsDataURL(file);
            thumbs.appendChild(wrap);
        });
        if (files.length > MAX_FILES) {
            const note = document.createElement('div');
            note.className = 'note';
            note.textContent = 'Showing first ' + MAX_FILES + ' files of ' + files.length + '.';
            thumbs.appendChild(note);
        }
    }

    imagesInput.addEventListener('change', (e) => {
        showThumbnails(e.target.files);
        status.textContent = '';
    });

    // Basic drag & drop support on the file area
    ['dragenter', 'dragover'].forEach((evt) => {
        fileArea.addEventListener(evt, (e) => {
            e.preventDefault();
            fileArea.style.borderColor = '#c7ddff';
        });
    });
    ['dragleave', 'drop'].forEach((evt) => {
        fileArea.addEventListener(evt, (e) => {
            e.preventDefault();
            fileArea.style.borderColor = '';
        });
    });
    fileArea.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        if (!dt) return;
        const files = dt.files;
        imagesInput.files = files; // replace selection
        showThumbnails(files);
    });

    resetBtn.addEventListener('click', () => {
        form.reset();
        clearThumbs();
        status.textContent = 'Form reset.';
        setTimeout(() => (status.textContent = ''), 2000);
    });

    // Utility: read files into data URLs (image embedding into PDF)
    function readFilesAsDataURLs(files) {
        const list = Array.from(files).slice(0, MAX_FILES).filter((f) => f.type.startsWith('image/'));
        return Promise.all(
            list.map(
                (file) =>
                    new Promise((resolve) => {
                        const r = new FileReader();
                        r.onload = (e) => resolve({ name: file.name, dataUrl: e.target.result });
                        r.readAsDataURL(file);
                    })
            )
        );
    }

    // Build a printable element to be rendered into PDF
    function buildPrintableReport(formValues, images) {
        const wrap = document.createElement('div');
        wrap.style.fontFamily = 'Arial, Helvetica, sans-serif';
        wrap.style.padding = '18px';
        wrap.style.color = '#0b1220';
        wrap.innerHTML = `
            <h2 style="margin:0 0 6px">Technical Accident Report</h2>
            <small style="color:#6b7280">Generated: ${new Date().toLocaleString()}</small>
            <hr style="margin:12px 0">
            <table style="width:100%;border-collapse:collapse;font-size:14px">
                <tr><td style="padding:6px;font-weight:600;width:160px">Device Type</td><td style="padding:6px">${escapeHtml(formValues.deviceType)}</td></tr>
                <tr><td style="padding:6px;font-weight:600">Owner / Username</td><td style="padding:6px">${escapeHtml(formValues.deviceUser)}</td></tr>
                <tr><td style="padding:6px;font-weight:600">Serial</td><td style="padding:6px">${escapeHtml(formValues.serial)}</td></tr>
                <tr><td style="padding:6px;font-weight:600">Date</td><td style="padding:6px">${escapeHtml(formValues.accidentDate)}</td></tr>
            </table>
            <h3 style="margin-top:12px;margin-bottom:6px">Description</h3>
            <div style="white-space:pre-wrap;border:1px solid #e6e9ef;padding:10px;border-radius:6px">${escapeHtml(formValues.description)}</div>
        `;

        if (images && images.length) {
            const gallery = document.createElement('div');
            gallery.style.display = 'flex';
            gallery.style.flexWrap = 'wrap';
            gallery.style.gap = '8px';
            gallery.style.marginTop = '12px';
            images.forEach((img) => {
                const c = document.createElement('div');
                c.style.width = '160px';
                c.style.border = '1px solid #e6e9ef';
                c.style.padding = '6px';
                c.style.borderRadius = '6px';
                c.style.background = '#fff';
                const imageEl = document.createElement('img');
                imageEl.src = img.dataUrl;
                imageEl.alt = img.name;
                imageEl.style.maxWidth = '100%';
                imageEl.style.height = 'auto';
                c.appendChild(imageEl);
                const caption = document.createElement('div');
                caption.style.fontSize = '12px';
                caption.style.color = '#444';
                caption.style.marginTop = '6px';
                caption.textContent = img.name;
                c.appendChild(caption);
                gallery.appendChild(c);
            });
            wrap.appendChild(document.createElement('hr'));
            const h = document.createElement('h3');
            h.textContent = 'Attached images';
            h.style.marginTop = '8px';
            wrap.appendChild(h);
            wrap.appendChild(gallery);
        }

        return wrap;
    }

    // basic HTML escape to avoid injection into printable content
    function escapeHtml(s) {
        if (!s) return '';
        return String(s).replace(/[&<>\"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\\': '&#92;', '"': '&quot;' }[c];
        });
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        status.textContent = '';
        if (!form.checkValidity()) {
            status.textContent = 'Please fill in all required fields.';
            form.reportValidity();
            return;
        }

        const files = imagesInput.files || [];
        if (files.length > MAX_FILES) {
            status.textContent = 'Please select up to ' + MAX_FILES + ' images.';
            return;
        }

        try {
            status.textContent = 'Preparing PDF...';
            const images = await readFilesAsDataURLs(files);

            const data = {
                deviceType: form.deviceType.value,
                deviceUser: form.deviceUser.value,
                serial: form.serial.value,
                accidentDate: form.accidentDate.value,
                description: form.description.value,
            };

            const printable = buildPrintableReport(data, images);

            // Options for html2pdf
            const opt = {
                margin: 12,
                filename: `Technical_Accident_Report_${(data.serial || 'NoSerial').replace(/[^a-z0-9_\-]/gi, '_')}.pdf`,
                image: { type: 'jpeg', quality: 0.92 },
                html2canvas: { scale: 2, useCORS: true },
                jsPDF: { unit: 'pt', format: 'a4', orientation: 'portrait' },
            };

            // generate and save PDF
            await html2pdf().set(opt).from(printable).save();

            status.textContent = '✅ PDF generated successfully! The file was downloaded to your device.';
            form.reset();
            clearThumbs();
            setTimeout(() => (status.textContent = ''), 6000);
        } catch (err) {
            console.error(err);
            status.textContent = 'Error generating PDF: ' + (err && err.message ? err.message : String(err));
        }
    });
})();