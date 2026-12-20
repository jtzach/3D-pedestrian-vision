(() => {
  "use strict";
  const buttons = Array.from(document.querySelectorAll("#time [data-door]"));
  const initial = buttons.map(button => button.getAttribute("aria-pressed") === "true");
  const values = initial.slice();
  function show() {
    buttons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(values[i]));
      button.textContent = values[i] ? "Open" : "Closed";
      const door = i % 2 ? "B" : "A";
      const visit = i < 2 ? "First" : "Second";
      button.setAttribute("aria-label", visit + " visit, door " + door + ", " + button.textContent.toLowerCase());
    });
    const [a1, b1, a2, b2] = values;
    const one = a1 && b1, two = a2 && b2;
    const merged = (a1 || a2) && (b1 || b2);
    const title = document.createElement("b");
    title.textContent = one && two ? "Both visits." :
      one ? "First visit only." : two ? "Second visit only." : "Neither visit.";
    const why = !merged ? "At least one door stayed closed across both visits. Even a merged map rules out this route." :
      one && two ? "Both doors were open on each visit. The merged map agrees." :
      one || two ? "A merged map shows a route, but loses the evidence of when you could use it." :
      "A merged map invents a route. It combines the open door from the first visit with the other open door from the second.";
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
