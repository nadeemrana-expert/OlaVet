import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { pageTitle } from '../../../core/page-title.strategy';
import { AuthService } from '../../../core/services/auth.service';
import { LabService } from '../../../core/services/lab.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import {
  PriceLine,
  PriceRowsComponent,
} from '../../../shared/components/price-rows/price-rows.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';
import { WhatOwnersSayComponent } from '../../../shared/components/what-owners-say/what-owners-say.component';
import { load } from '../../../shared/load';
import { plural } from '../../../shared/pipes/plural.pipe';
import { addressLines } from '../../../shared/text';
import { LabTestsEditorComponent } from '../lab-tests-editor/lab-tests-editor.component';

/** A lab: owners read what it tests and for how much, its technicians and an admin change that. */
@Component({
  selector: 'app-lab-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    IconComponent,
    LabTestsEditorComponent,
    LoadStateComponent,
    PriceRowsComponent,
    StarsComponent,
    WhatOwnersSayComponent,
  ],
  templateUrl: './lab-detail.component.html',
})
export class LabDetailComponent {
  private readonly labs = inject(LabService);
  private readonly auth = inject(AuthService);
  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  /** The technicians' own lab: their menu opens it, so there is no list to go back to. */
  protected readonly isOwn = this.auth.currentUser()?.labId === this.id;
  /** The API checks the same. */
  protected readonly mayEdit =
    this.auth.hasPermission(Permissions.LabsUpdate) && (this.isAdmin || this.isOwn);
  protected readonly mayBook = this.auth.hasPermission(Permissions.AppointmentsCreate);

  protected readonly lab = load(() => this.labs.getById(this.id));
  /** The editor loads its own, with those the lab doesn't offer. */
  protected readonly tests = load(() => (this.mayEdit ? of([]) : this.labs.getTests(this.id)));
  protected readonly reviews = load(() => this.labs.getReviews(this.id));

  protected readonly priceList = computed(() =>
    this.tests.value()?.map((test): PriceLine => ({
      name: test.labTestName,
      about: test.labTestDescription || test.labTestType,
      price: test.price,
      listPrice: test.listPrice,
      note: test.turnaroundTimeHours
        ? `Results in about ${inPeoplesTime(test.turnaroundTimeHours)}`
        : '',
    })),
  );
  protected readonly address = addressLines;

  constructor() {
    pageTitle(() => (this.isOwn ? 'Tests and fees' : this.lab.value()?.labName));
  }
}

/** "4 hours", "24 hours", and "3 days" rather than 72 hours. */
const inPeoplesTime = (hours: number): string =>
  hours > 24 && hours % 24 === 0 ? plural(hours / 24, 'day') : plural(hours, 'hour');
