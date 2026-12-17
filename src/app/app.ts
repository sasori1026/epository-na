import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ActiveView } from './models/formwork';
import { FormworkState } from './services/formwork-state';
import { CalculatorView } from './components/calculator-view';
import { PlanEditor } from './components/plan-editor';
import { CutoffReuseView } from './components/cutoff-reuse-view';
import { RotationDashboardView } from './components/rotation-dashboard-view';
import { CatalogSheetsView } from './components/catalog-sheets-view';
import { AiAssistantView } from './components/ai-assistant-view';

@Component({
  selector: 'app-root',
  imports: [
    MatIconModule,
    CalculatorView,
    PlanEditor,
    CutoffReuseView,
    RotationDashboardView,
    CatalogSheetsView,
    AiAssistantView,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly state = inject(FormworkState);

  readonly navItems: { id: ActiveView; label: string }[] = [
    { id: 'calculator', label: 'Calculadora' },
    { id: 'editor', label: 'Plano Vectorial' },
    { id: 'cutoffs', label: 'Recortes' },
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'catalog', label: 'Catálogos' },
    { id: 'ai', label: 'Asistente IA' },
  ];

  printReport(): void {
    const view = this.state.activeView();
    if (view !== 'calculator' && view !== 'cutoffs' && view !== 'dashboard') {
      this.state.activeView.set('calculator');
      setTimeout(() => window.print(), 120);
    } else {
      window.print();
    }
  }
}
