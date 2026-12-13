
  (function () {
    var parts = document.querySelectorAll("[data-part]");

    function setActive(name, on) {
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].getAttribute("data-part") === name) {
          parts[i].classList.toggle("is-active", on);
        }
      }
    }

    /* Clicking a part of the diagram or the key just scrolls to its section */
    function goTo(name) {
      var target = document.getElementById("p-" + name);
      if (!target) { return; }
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    for (var i = 0; i < parts.length; i++) {
      (function (el) {
        var name = el.getAttribute("data-part");
        var isTrigger = el.tagName.toLowerCase() === "g" || el.classList.contains("key-row");
        /* The section cards below have no hover or highlight effect */
        if (!isTrigger) { return; }

        el.addEventListener("mouseenter", function () { setActive(name, true); });
        el.addEventListener("mouseleave", function () { setActive(name, false); });
        el.addEventListener("focus", function () { setActive(name, true); });
        el.addEventListener("blur", function () { setActive(name, false); });

        if (isTrigger) {
          el.addEventListener("click", function () { goTo(name); });
          el.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goTo(name); }
          });
        }
      })(parts[i]);
    }
  })();
