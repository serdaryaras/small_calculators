/* Shared by the Next.js calculators and the standalone tank calculator. */
(function () {
  var pointer = null;

  function isNumericInput(element) {
    if (!(element instanceof HTMLInputElement) || element.disabled || element.readOnly) {
      return false;
    }
    if (element.type === "number") return true;
    if (element.type !== "text") return false;
    var mode = element.getAttribute("inputmode");
    return mode === "decimal" || mode === "numeric";
  }

  function selectAll(input) {
    if (document.activeElement === input && isNumericInput(input)) {
      input.select();
    }
  }

  function selectAfterUpdate(input) {
    selectAll(input);
    // Some calculators update the displayed value when the input receives focus.
    window.setTimeout(function () {
      selectAll(input);
    }, 0);
  }

  document.addEventListener("pointerdown", function (event) {
    pointer = isNumericInput(event.target)
      ? { input: event.target, x: event.clientX, y: event.clientY }
      : null;
  }, true);

  document.addEventListener("pointercancel", function () {
    pointer = null;
  }, true);

  document.addEventListener("focusin", function (event) {
    if (isNumericInput(event.target)) {
      selectAfterUpdate(event.target);
    }
  });

  document.addEventListener("click", function (event) {
    var input = event.target;
    if (!isNumericInput(input)) return;
    var dragged =
      pointer &&
      pointer.input === input &&
      Math.abs(event.clientX - pointer.x) + Math.abs(event.clientY - pointer.y) > 8;
    pointer = null;
    // Preserve a partial selection made by deliberately dragging across the value.
    if (dragged) return;
    selectAfterUpdate(input);
  });
})();

