
  // Embed mode (?embed=1): the page shows only the questionnaire, for an iFrame
  // on a sister site. Set before the page draws, so the site header never flashes.
  if (/[?&]embed=1(&|$)/.test(location.search)) { document.documentElement.classList.add("embed"); }
