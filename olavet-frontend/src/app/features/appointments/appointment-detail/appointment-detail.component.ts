import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AppointmentService } from '../../../core/services/appointment.service';
import { LabAppointment, VetAppointment } from '../../../core/models/appointment.model';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { StatusBadgePipe } from '../../../shared/pipes/status-badge.pipe';

@Component({
  selector: 'app-appointment-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, LoadingSpinnerComponent, StatusBadgePipe],
  template: `
    @if (loading) {
      <app-loading-spinner message="Loading appointment…" />
    } @else if (vet) {
      <a routerLink="/appointments" class="back-link">← Back</a>
      <div class="detail-card">
        <div class="detail-header">
          <h1>Vet appointment #{{ vet.vetAppointmentId }}</h1>
          <span [class]="vet.status | statusBadge">{{ vet.status }}</span>
        </div>
        <div class="info-grid">
          <div class="info-item"><span class="label">Date & Time</span><span class="value">{{ vet.appointmentDateTime | date:'full' }}</span></div>
          <div class="info-item"><span class="label">Pet</span><span class="value">{{ vet.petName }}</span></div>
          <div class="info-item"><span class="label">Owner</span><span class="value">{{ vet.ownerName }}</span></div>
          <div class="info-item"><span class="label">Vet</span><span class="value">{{ vet.vetName }}</span></div>
          <div class="info-item"><span class="label">Type</span><span class="value">{{ vet.appointmentType }}</span></div>
          <div class="info-item"><span class="label">Fee</span><span class="value">{{ vet.fee | currency }}</span></div>
          <div class="info-item"><span class="label">Reason</span><span class="value">{{ vet.reason || '—' }}</span></div>
          <div class="info-item"><span class="label">Notes</span><span class="value">{{ vet.notes || '—' }}</span></div>
        </div>
      </div>
    } @else if (lab) {
      <a routerLink="/appointments" class="back-link">← Back</a>
      <div class="detail-card">
        <div class="detail-header">
          <h1>Lab appointment #{{ lab.labAppointmentId }}</h1>
          <span [class]="lab.status | statusBadge">{{ lab.status }}</span>
        </div>
        <div class="info-grid">
          <div class="info-item"><span class="label">Date & Time</span><span class="value">{{ lab.appointmentDateTime | date:'full' }}</span></div>
          <div class="info-item"><span class="label">Pet</span><span class="value">{{ lab.petName }}</span></div>
          <div class="info-item"><span class="label">Owner</span><span class="value">{{ lab.ownerName }}</span></div>
          <div class="info-item"><span class="label">Lab</span><span class="value">{{ lab.labName }}</span></div>
          <div class="info-item"><span class="label">Total fee</span><span class="value">{{ lab.totalFee | currency }}</span></div>
          <div class="info-item"><span class="label">Notes</span><span class="value">{{ lab.notes || '—' }}</span></div>
        </div>
        <h2 class="tests-title">Tests</h2>
        <table class="tests">
          <thead><tr><th>Test</th><th>Fee</th><th>Result</th></tr></thead>
          <tbody>
            @for (test of lab.tests; track test.labAppointmentTestId) {
              <tr>
                <td>{{ test.testName }}</td>
                <td>{{ test.fee | currency }}</td>
                <td>{{ test.testResult || 'Awaiting result' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <a routerLink="/appointments" class="back-link">← Back</a>
      <p>Appointment not found.</p>
    }
  `,
  styles: [`
    .back-link { display: inline-block; margin-bottom: 1rem; color: #667eea; text-decoration: none; &:hover { text-decoration: underline; } }
    .detail-card { background: #fff; border-radius: 12px; padding: 2rem; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
    .detail-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; h1 { margin: 0; font-size: 1.4rem; } }
    .info-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; }
    .info-item { display: flex; flex-direction: column; padding: 0.5rem 0; }
    .label { font-size: 0.8rem; color: #888; margin-bottom: 0.2rem; }
    .value { font-size: 0.95rem; color: #333; font-weight: 500; }
    .tests-title { font-size: 1.1rem; margin: 1.5rem 0 0.5rem; }
    .tests { width: 100%; border-collapse: collapse; th, td { text-align: left; padding: 0.5rem; border-bottom: 1px solid #edf2f7; } }
    :host ::ng-deep { .badge { padding: 3px 10px; border-radius: 12px; font-size: 0.75rem; font-weight: 600; }
      .badge-success { background: #c6f6d5; color: #276749; } .badge-warning { background: #fefcbf; color: #975a16; }
      .badge-danger { background: #fed7d7; color: #9b2c2c; } .badge-info { background: #bee3f8; color: #2a4365; }
      .badge-default { background: #edf2f7; color: #4a5568; } }
  `],
})
export class AppointmentDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private appointmentService = inject(AppointmentService);
  vet: VetAppointment | null = null;
  lab: LabAppointment | null = null;
  loading = true;

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const done = { error: () => (this.loading = false) };
    if (this.route.snapshot.data['kind'] === 'lab') {
      this.appointmentService.getLabAppointment(id).subscribe({
        ...done,
        next: (a) => { this.lab = a; this.loading = false; },
      });
    } else {
      this.appointmentService.getVetAppointment(id).subscribe({
        ...done,
        next: (a) => { this.vet = a; this.loading = false; },
      });
    }
  }
}
