import { html } from '../../components/html.js';
import { I } from '../../components/icons.js';
import { openSheet } from '../../components/sheet.js';
import { hasClaudeKey } from '../../data/store/selectors.js';
import { t } from '../../services/i18n/i18n.js';
import { lazy } from '../app/lazy.js';
import { openEditor } from '../product-editor/product-editor.js';
import { openBatchScan } from '../scanner/batch-scan.js';

const openProduceSheet = lazy(() => import('../produce/produce-sheet.js'), 'openProduceSheet');
const openReceipt = lazy(() => import('../receipt/receipt-sheet.js'), 'openReceipt');

export function openAddMenu() {
  const hasKey = hasClaudeKey();
  const sheet = openSheet({
    render: () => html`
      <div class="menu">
        <button class="menu-item" data-action="scan">${I.barcode}<span>${t('add.scan')}<small>${t('add.scanHint')}</small></span></button>
        <button class="menu-item" data-action="ticket">${I.receipt}<span>${t('add.ticket')}<small>${t(hasKey ? 'add.ticketHint' : 'add.needsKey')}</small></span></button>
        <button class="menu-item" data-action="produce">${I.apple}<span>${t('add.produce')}<small>${t('add.produceHint')}</small></span></button>
        <button class="menu-item" data-action="manual">${I.pencil}<span>${t('add.other')}<small>${t('add.otherHint')}</small></span></button>
        <button class="secondary" data-action="close">${t('common.cancel')}</button>
      </div>`,
    actions: {
      scan: () => {
        sheet.close();
        openBatchScan();
      },
      ticket: () => {
        sheet.close();
        openReceipt();
      },
      produce: () => {
        sheet.close();
        openProduceSheet();
      },
      manual: () => {
        sheet.close();
        openEditor({ mode: 'manual' });
      }
    }
  });
}
