  (function () {
    var app       = document.getElementById("quizApp");
    var form      = document.getElementById("kneeForm");
    var slides    = [].slice.call(form.querySelectorAll(".q-slide"));
    var totalQ    = slides.length;
    var about     = document.getElementById("qAbout");
    var steps     = slides.concat([about]); /* About you is the last step, never scored */
    var navWrap   = document.getElementById("quizNav");
    var backBtn   = document.getElementById("backBtn");
    var nextBtn   = document.getElementById("nextBtn");
    var fill      = document.getElementById("progressFill");
    var meta      = document.getElementById("progressMeta");
    var resultEl  = document.getElementById("result");
    var exitBtn   = document.getElementById("quizExit");
    var retakeBtn = document.getElementById("retakeBtn");
    var doneBtn   = document.getElementById("doneBtn");
    var scoreNum  = document.getElementById("scoreNum");
    var dial      = document.getElementById("resultDial");
    var bandName  = document.getElementById("bandName");
    var bandAdvice= document.getElementById("bandAdvice");
    var scanNote  = document.getElementById("scanNote");
    var listEl    = document.getElementById("breakdownList");
    var pdfName   = document.getElementById("pdfName");
    var pdfBtn    = document.getElementById("pdfBtn");
    var mailTo    = document.getElementById("mailTo");
    var mailBtn   = document.getElementById("mailBtn");
    var mailMsg   = document.getElementById("mailMsg");
    var last      = null; /* the latest result, for the PDF report */
    var current   = 0;
    var reduce    = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* Short Knee Score. Each question is answered 0 to 10, where 10 is best.
       The weights below are the proprietary weightings, held as whole numbers
       (x100) so they sum to exactly 100 and the maths cannot drift. */
    var weights = {
      q1: 15,
      q2: 7,
      q3: 7,
      q4: 10,
      q5: 10,
      q6: 8,
      q7: 8,
      q8: 10,
      q9: 12,
      q10: 13
    };

    var topicOf = {
      q1: "Comfort",
      q2: "Stiffness",
      q3: "Swelling",
      q4: "Stability",
      q5: "Walking",
      q6: "Stairs",
      q7: "Kneeling",
      q8: "Mechanical symptoms",
      q9: "Activity level",
      q10: "Overall function"
    };
    var bands = [
      { min: 85, name: "Optimal (85\u2013100)", advice: "Your knee is working well. Keep active, keep your legs strong, and retest if anything changes." },
      { min: 70, name: "Good (70\u201384)", advice: "Your knee works well most of the time. Start a structured strengthening programme for six weeks, then retest." },
      { min: 60, name: "Fair (60\u201369)", advice: "Your knee is limiting you. Book a review with a physiotherapist or GP to discuss supervised rehabilitation and, if appropriate, an injection." },
      { min: 0,  name: "Pay attention (0\u201359)", advice: "This is affecting your daily life quite significantly. You may require a specialist review and possibly some imaging such as an MRI scan." }
    ];

    function groupName(i) { return slides[i].querySelector("input").name; }
    function answered(i)  { return !!form.querySelector('input[name="' + groupName(i) + '"]:checked'); }

    var embed = document.documentElement.classList.contains("embed");

    // The address bar shows #quiz while the test is open, so the link can be
    // copied and shared. Any history (h=...) in the address is kept.
    function setQuizHash(on) {
      var parts = window.location.hash.replace(/^#/, "").split("&").filter(function (p) { return p && p !== "quiz"; });
      if (on) { parts.unshift("quiz"); }
      var next = parts.length ? "#" + parts.join("&") : "";
      if (next !== window.location.hash && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search + next);
      }
    }
    function open() {
      if (window.SGObs) { window.SGObs.event("quiz.started"); }
      app.hidden = false;
      app.classList.add("open");
      document.body.style.overflow = "hidden";
      setQuizHash(true);
      reset();
    }
    function close() {
      if (embed) { return; }
      app.classList.remove("open");
      app.hidden = true;
      document.body.style.overflow = "";
      setQuizHash(false);
    }
    function reset() {
      form.reset();
      pdfName.value = "";
      mailTo.value = "";
      mailMsg.textContent = "";
      last = null;
      resultEl.classList.remove("show");
      navWrap.style.display = "";
      current = 0;
      show(0);
    }

    /* About you: both questions are optional, so this step is always complete */
    function aboutDone() { return true; }
    function aboutText() {
      var age = document.getElementById("aboutAge").value.trim();
      var sex = form.querySelector('input[name="sex"]:checked');
      return { age: /^\d{1,3}$/.test(age) && +age >= 1 && +age <= 120 ? age : "Not given", sex: sex ? sex.value : "Not given" };
    }

    function show(i) {
      current = i;
      steps.forEach(function (s, idx) { s.classList.toggle("active", idx === i); });
      var pct = ((i + 1) / steps.length) * 100;
      fill.style.width = pct + "%";
      meta.textContent = i < totalQ ? "Question " + (i + 1) + " of " + totalQ : "About you";
      backBtn.disabled = (i === 0);
      nextBtn.textContent = (i === steps.length - 1) ? "See my results" : "Next";
      nextBtn.disabled = i < totalQ ? !answered(i) : !aboutDone();
      var h = steps[i].querySelector(".q-title");
      if (h) { h.focus(); }
    }

    form.addEventListener("change", function (e) {
      if (!e.target.name) { return; }
      if (current >= totalQ) { nextBtn.disabled = !aboutDone(); return; }
      if (e.target.name !== groupName(current)) { nextBtn.disabled = !answered(current); return; }
      nextBtn.disabled = false;
      window.setTimeout(function () { show(current + 1); }, reduce ? 0 : 300);
    });
    /* Enter in the age box goes on, as the Next button would */
    form.addEventListener("submit", function (e) { e.preventDefault(); nextBtn.click(); });

    nextBtn.addEventListener("click", function () {
      if (current < totalQ ? !answered(current) : !aboutDone()) { return; }
      if (current < steps.length - 1) { show(current + 1); } else { finish(); }
    });
    backBtn.addEventListener("click", function () { if (current > 0) { show(current - 1); } });
    exitBtn.addEventListener("click", close);
    doneBtn.addEventListener("click", close);
    retakeBtn.addEventListener("click", reset);

    function firstUnanswered() {
      for (var i = 0; i < totalQ; i++) { if (!answered(i)) { return i; } }
      return -1;
    }

    function finish() {
      var u = firstUnanswered();
      if (u > -1) { show(u); return; }
      if (!aboutDone()) { show(totalQ); return; }
      if (window.SGObs) { window.SGObs.event("quiz.finished"); }

      /* Answers are held as halves (0 to 20) and weights as hundredths, so the
         weighted total is a whole number. Dividing by 20 gives the score out of
         100, rounded half up, exactly as the scoring sheet does it. */
      var totalWeighted = 0;
      var perQ = [];
      for (var i = 0; i < totalQ; i++) {
        var name = groupName(i);
        var val = parseFloat(form.querySelector('input[name="' + name + '"]:checked').value);
        totalWeighted += Math.round(val * 2) * weights[name];
        perQ.push({ topic: topicOf[name], pct: Math.round(val * 10) });
      }

      var score = Math.floor(totalWeighted / 20) + ((totalWeighted % 20) >= 10 ? 1 : 0);
      var band = bands.find(function (b) { return score >= b.min; });

      last = { score: score, band: band, perQ: perQ, when: new Date(), about: aboutText() };

      scoreNum.textContent = score;
      dial.style.setProperty("--value", score);
      bandName.textContent = band.name;
      bandAdvice.textContent = band.advice;
      scanNote.hidden = score >= 60;

      listEl.innerHTML = "";
      perQ.forEach(function (r) {
        var row = document.createElement("div");
        row.className = "cat";
        row.innerHTML =
          '<span class="cat-name">' + r.topic + '</span>' +
          '<div class="cat-track"><div class="cat-fill"></div></div>' +
          '<span class="cat-val">' + r.pct + '</span>';
        row.querySelector(".cat-fill").style.width = r.pct + "%"; /* set here, not in a style attribute (CSP) */
        listEl.appendChild(row);
      });

      navWrap.style.display = "none";
      steps.forEach(function (s) { s.classList.remove("active"); });
      fill.style.width = "100%";
      meta.textContent = "Complete";
      resultEl.classList.add("show");
      resultEl.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      var rh = resultEl.querySelector("h3");
      if (rh) { rh.focus(); }
    }

    /* PDF report. Built on the page and saved with the browser's own
       "Save as PDF". The name box is read once, at save time. Nothing is
       stored or sent anywhere. */
    function esc(v) {
      return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    /* Earlier results carried in the PDF link, e.g. #h=2026-10-08.48,2026-10-22.55
       The part after # is never sent to the server, and nothing is stored on the
       device. Each new PDF link carries the earlier scores plus the new one. */
    function readHistory() {
      var m = /(?:^#|[&;])h=([^&;]*)/.exec(window.location.hash);
      if (!m) { return []; }
      return m[1].split(",").filter(function (e) { return /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\.\d{1,3}$/.test(e); })
        .slice(-12).map(function (e) { var p = e.split("."); return { date: p[0], score: Number(p[1]) }; });
    }
    var pastScores = readHistory();
    function isoDate(d) {
      return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    }
    function ukDate(iso) { var p = iso.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
    /* The link to the next test. "?report=" counts the reports so the link never
       matches the page it came from; browsers drop such links from PDFs. */
    function retakeLink(score, when, hashPrefix) {
      var base = window.location.href.split("#")[0].split("?")[0];
      return base + "?report=" + (pastScores.length + 1) + "#" + hashPrefix + historyTag(score, when);
    }
    function historyTag(score, when) {
      return "h=" + pastScores.concat([{ date: isoDate(when), score: score }]).slice(-12)
        .map(function (e) { return e.date + "." + e.score; }).join(",");
    }
    function trackRows(score, when) {
      var rows = pastScores.map(function (e) {
        return '<tr><td>' + esc(ukDate(e.date)) + '</td><td>' + e.score + '</td><td>Earlier report</td></tr>';
      });
      var note = "This report";
      if (pastScores.length) {
        var diff = score - pastScores[pastScores.length - 1].score;
        note += diff > 0 ? " (up " + diff + " since last report)" : diff < 0 ? " (down " + (-diff) + " since last report)" : " (same as last report)";
      }
      rows.push('<tr><td>' + esc(when.toLocaleDateString("en-GB")) + '</td><td>' + score + '</td><td>' + note + '</td></tr>');
      for (var i = Math.max(1, 4 - rows.length); i > 0; i--) { rows.push('<tr><td></td><td></td><td></td></tr>'); }
      return rows.join("");
    }
    function levelOf(score) { return score >= 70 ? "good" : score >= 60 ? "fair" : "poor"; }
    function longDate(d) {
      return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) +
        " at " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    }

    function reportHtml(r, name) {
      var lv = levelOf(r.score);
      var c = 2 * Math.PI * 52;
      var on = r.score / 100 * c;
      var answers = slides.map(function (s) {
        var input = s.querySelector("input:checked");
        var label = input ? form.querySelector('label[for="' + input.id + '"]') : null;
        return [s.querySelector(".q-title").textContent, label ? label.textContent : "Not answered"];
      });
      var url = location.href.split("#")[0].split("?")[0];
      return '<div class="rp-head"><span class="rp-mark">My<b>Knee</b>Score</span><span class="rp-kind">Knee score report</span></div>' +
        '<h1 class="rp-title">Short Knee Score</h1>' +
        '<div class="rp-meta">' +
        '<div><span class="rp-k">Name</span><span class="rp-v">' + (name ? esc(name) : "Not given") + '</span></div>' +
        '<div><span class="rp-k">Completed</span><span class="rp-v">' + esc(longDate(r.when)) + '</span></div>' +
        '<div><span class="rp-k">Questions answered</span><span class="rp-v">' + totalQ + ' of ' + totalQ + '</span></div>' +
        '<div><span class="rp-k">Age</span><span class="rp-v">' + esc(r.about.age) + '</span></div>' +
        '<div><span class="rp-k">Sex</span><span class="rp-v">' + esc(r.about.sex) + '</span></div></div>' +
        '<div class="rp-score"><svg class="rp-ring" viewBox="0 0 120 120" aria-hidden="true">' +
        '<circle class="rp-ring-track" cx="60" cy="60" r="52"></circle>' +
        '<circle class="rp-ring-fill rp-' + lv + '" cx="60" cy="60" r="52" stroke-dasharray="' + on.toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 60 60)"></circle></svg>' +
        '<div><p class="rp-big">' + r.score + '<small> out of 100</small></p>' +
        '<p class="rp-chip rp-bg-' + lv + '">' + esc(r.band.name) + '</p>' +
        '<p class="rp-dir">Higher score = better knee function</p></div>' +
        '<div class="rp-key"><p class="rp-k">Colour key</p>' +
        '<p><span class="rp-dot rp-bg-good"></span>Optimal 85 to 100, Good 70 to 84</p>' +
        '<p><span class="rp-dot rp-bg-fair"></span>Fair: 60 to 69</p>' +
        '<p><span class="rp-dot rp-bg-poor"></span>Pay attention: 0 to 59</p></div></div>' +
        '<div class="rp-sec"><h2>What your score means</h2><p>' + esc(r.band.advice) + '</p></div>' +
        (r.score < 60 ? '<p class="rp-scan">Consider a clinical review that may result in a knee scan. <a href="https://mykneescan.com/?utm_source=mykneescore&utm_medium=referral&utm_campaign=result">mykneescan.com</a></p>' : '') +
        '<div class="rp-sec"><h2>How your score breaks down (out of 100)</h2>' +
        r.perQ.map(function (q) {
          var ql = q.pct >= 70 ? "good" : q.pct >= 40 ? "fair" : "poor";
          return '<div class="rp-bar"><span class="rp-bar-name">' + esc(q.topic) + '</span>' +
            '<span class="rp-bar-track"><span class="rp-bar-fill rp-' + ql + '" data-w="' + q.pct + '"></span></span>' +
            '<span class="rp-bar-val">' + q.pct + '</span></div>';
        }).join("") + '</div>' +
        '<div class="rp-sec"><h2>Your answers</h2><table class="rp-table"><thead><tr><th>#</th><th>Question</th><th>Your answer</th></tr></thead><tbody>' +
        answers.map(function (a, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(a[0]) + '</td><td>' + esc(a[1]) + '</td></tr>'; }).join("") +
        '</tbody></table></div>' +
        '<div class="rp-sec rp-track"><h2>Track your progress</h2><p>Use the link below to take the test again in two to four weeks. Your next report will list these scores too.</p>' +
        '<table class="rp-table"><thead><tr><th>Date</th><th>Score</th><th>Notes</th></tr></thead><tbody>' +
        trackRows(r.score, r.when) + '</tbody></table></div>' +
        '<p class="rp-foot">Retake the test at <a ' + 'href="' + esc(retakeLink(r.score, r.when, "quiz&")) + '">' + esc(url.replace(/^https?:\/\//, "")) + '</a>. ' +
        'The link carries your dates and scores, so your next report lists them too. ' +
        'This report was made on your device. Nothing you entered was saved or sent to us. ' +
        'A score is not a diagnosis and does not replace advice from a doctor or physiotherapist.</p>';
    }

    if (pastScores.length) {
      var ph = document.getElementById("pdfHistory");
      ph.textContent = pastScores.length + " earlier score" + (pastScores.length === 1 ? "" : "s") + " from your PDF link will be added to this report.";
      ph.hidden = false;
    }

    /* Email a copy: opens the patient's own email app with the results and their
       personal link. Nothing passes through this site and the address is not kept. */
    function mailText(r, name) {
      var lines = ["My Knee Score results", "", "Short Knee Score"];
      if (name) { lines.push("Name: " + name); }
      lines.push("Completed: " + longDate(r.when));
      lines.push("Age: " + r.about.age, "Sex: " + r.about.sex);
      lines.push("Score: " + r.score + " out of 100 (" + r.band.name + ")");
      lines.push("", "How your score breaks down (out of 100):");
      r.perQ.forEach(function (q) { lines.push("- " + q.topic + ": " + q.pct); });
      lines.push("", "Your scores so far:");
      pastScores.forEach(function (e) { lines.push("- " + ukDate(e.date) + ": " + e.score); });
      lines.push("- " + r.when.toLocaleDateString("en-GB") + ": " + r.score + " (this test)");
      lines.push("", "Your personal link for your next test. It keeps your scores so far, so use this link each time:",
        retakeLink(r.score, r.when, "quiz&"),
        "", "For a full copy with every answer, attach the PDF report you saved.",
        "A score is not a diagnosis and does not replace advice from a doctor or physiotherapist.",
        "", "mykneescore.com");
      return lines.join("\n");
    }

    mailBtn.addEventListener("click", function () {
      if (!last) { return; }
      var to = mailTo.value.trim();
      if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(to)) {
        mailMsg.textContent = "Please enter a valid email address.";
        mailTo.focus();
        return;
      }
      var subject = "My Knee Score results - " + last.when.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      window.location.href = "mailto:" + to + "?subject=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(mailText(last, pdfName.value.trim()));
      /* One-off: the address is cleared straight away */
      mailTo.value = "";
      mailMsg.textContent = "Your email app should open now. Press Send to get your copy.";
    });

    pdfBtn.addEventListener("click", function () {
      if (!last) { return; }
      var el = document.getElementById("pdfReport");
      if (!el) {
        el = document.createElement("div");
        el.id = "pdfReport";
        el.className = "pdf-report";
        el.setAttribute("aria-hidden", "true");
        document.body.appendChild(el);
      }
      el.innerHTML = reportHtml(last, pdfName.value.trim());
      /* Bar widths set here, not in style attributes (CSP) */
      [].forEach.call(el.querySelectorAll("[data-w]"), function (b) { b.style.width = b.getAttribute("data-w") + "%"; });
      var oldTitle = document.title;
      /* The browser uses the title as the PDF file name */
      document.title = "My Knee Score report - " + last.when.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      document.body.classList.add("print-report");
      function done() {
        document.body.classList.remove("print-report");
        document.title = oldTitle;
        el.innerHTML = "";
        window.removeEventListener("afterprint", done);
      }
      window.addEventListener("afterprint", done);
      window.print();
    });

    [].forEach.call(document.querySelectorAll("[data-open-quiz]"), function (el) {
      el.addEventListener("click", function (e) { e.preventDefault(); open(); });
    });

    if (embed || /^#quiz(&|$)/.test(window.location.hash)) { open(); }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && app.classList.contains("open")) { close(); }
    });
  })();
