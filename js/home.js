/* Samples.frz — gallery filter. No dependencies. */
(function () {
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-filter]"));
  var cards = Array.prototype.slice.call(document.querySelectorAll(".card[data-type]"));
  if (!chips.length || !cards.length) return;

  function apply(filter) {
    cards.forEach(function (card) {
      var show = filter === "all" || card.getAttribute("data-type") === filter;
      card.classList.toggle("is-hidden", !show);
    });
    chips.forEach(function (chip) {
      var on = chip.getAttribute("data-filter") === filter;
      chip.classList.toggle("is-on", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      apply(chip.getAttribute("data-filter"));
    });
  });

  /* Deep link: index.html?type=gym opens with that filter. */
  var wanted = new URLSearchParams(window.location.search).get("type");
  if (wanted && document.querySelector('.chip[data-filter="' + wanted + '"]')) {
    apply(wanted);
  }
})();
