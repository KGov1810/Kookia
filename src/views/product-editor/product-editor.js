import { openSheet } from '../../components/sheet.js';
import { editorActions } from './editor-actions.js';
import { handleEditorInput } from './editor-input.js';
import { handleBarcode, handleProductPhoto } from './editor-recognition.js';
import { renderEditor } from './editor-render.js';
import { autoSave, markClean } from './editor-save.js';
import { createEditorContext } from './editor-state.js';

export function openEditor(options = {}) {
  const ctx = createEditorContext(options);
  const { p, isNew, mode, filePromise, barcode } = ctx;
  markClean(ctx);
  ctx.sheet = openSheet({
    tall: true,
    render: () => renderEditor(ctx),
    actions: editorActions(ctx),
    onInput: (event) => handleEditorInput(ctx, event),
    onClose: () => autoSave(ctx)
  });

  if (barcode) handleBarcode(ctx, barcode, options.lookup);
  if (filePromise) {
    filePromise.then((file) => {
      if (file && ctx.sheet.isOpen) handleProductPhoto(ctx, file);
    });
  }
  if (mode === 'manual' && isNew && !p.name && !barcode) {
    setTimeout(() => ctx.sheet.panel.querySelector('[name="name"]')?.focus(), 350);
  }
  return ctx.sheet;
}
