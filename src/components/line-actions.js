export function lineActions(lines, update) {
  const change = (fn) => (el) => {
    const line = lines()[Number(el.dataset.index)];
    if (!line) return;
    fn(line);
    update();
  };
  return {
    'toggle-line': change((line) => {
      line.selected = !line.selected;
      line.selectedTouched = true;
    }),
    'line-minus': change((line) => {
      line.count = Math.max(1, line.count - 1);
      line.countTouched = true;
    }),
    'line-plus': change((line) => {
      line.count = Math.min(99, line.count + 1);
      line.countTouched = true;
    })
  };
}
