(() => {
  "use strict";
  const buttons = Array.from(document.querySelectorAll("#time [data-door]"));
  const initial = buttons.map(button => button.getAttribute("aria-pressed") === "true");
  const values = initial.slice();
  function show() {
    buttons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(values[i]));
      button.textContent = values[i] ? "Ανοιχτή" : "Κλειστή";
      const door = i % 2 ? "Β" : "Α";
      const visit = i < 2 ? "Πρώτη" : "Δεύτερη";
      button.setAttribute("aria-label", visit + " επίσκεψη, πόρτα " + door + ", " + button.textContent.toLowerCase());
    });
    const [a1, b1, a2, b2] = values;
    const one = a1 && b1, two = a2 && b2;
    const merged = (a1 || a2) && (b1 || b2);
    const title = document.createElement("b");
    title.textContent = one && two ? "Περνάς και στις δύο επισκέψεις." :
      one ? "Περνάς μόνο στην πρώτη επίσκεψη." :
      two ? "Περνάς μόνο στη δεύτερη επίσκεψη." : "Δεν περνάς σε καμία επίσκεψη.";
    const why = !merged ? "Μία τουλάχιστον πόρτα παραμένει κλειστή και στις δύο λήψεις." :
      one && two ? "Και οι δύο πόρτες είναι ανοιχτές κάθε φορά." :
      one || two ? "Ο ενιαίος χάρτης δείχνει διαδρομή, αλλά δεν αποκαλύπτει πότε ήταν βατή." :
      "Ο ενιαίος χάρτης δείχνει λανθασμένα ότι περνάς. Συνδυάζει την ανοιχτή πόρτα της πρώτης επίσκεψης με την άλλη πόρτα της δεύτερης.";
    document.getElementById("timeResult").replaceChildren(title, " " + why);
  }
  buttons.forEach((button, i) => button.addEventListener("click", () => {
    values[i] = !values[i];
    show();
  }));
  document.getElementById("resetTime").addEventListener("click", () => {
    initial.forEach((v, i) => { values[i] = v; });
    show();
  });
  show();
})();
