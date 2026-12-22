import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { environment } from '@env/environment';
import { AuthService } from '@core/auth/auth.service';
import { MockDatabase } from '@core/mock/mock-database';
import { ToastService } from '@core/services/toast.service';
import { Icon } from '@shared/components/icon/icon';
import { ConfirmDialog } from '@shared/components/confirm-dialog/confirm-dialog';
import { Logo } from '@shared/components/logo/logo';
import { EnumLabelPipe } from '@shared/pipes/enum-label.pipe';
import { DemoInbox } from '../demo-inbox/demo-inbox';
import { navigationFor } from '../navigation';

/** Signed-in layout: sidebar navigation, top bar, and the routed page. */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    Icon,
    Logo,
    ConfirmDialog,
    EnumLabelPipe,
    DemoInbox,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  protected readonly isMock = environment.useMockBackend;
  protected readonly menuOpen = signal(false);
  protected readonly inboxOpen = signal(false);
  protected readonly resetOpen = signal(false);

  protected readonly sections = computed(() => navigationFor(this.auth.user()?.roles ?? []));
  protected readonly initials = computed(() => {
    const user = this.auth.user();
    const initials = `${user?.firstName.charAt(0) ?? ''}${user?.lastName.charAt(0) ?? ''}`;
    return initials.toUpperCase() || user?.email.charAt(0).toUpperCase() || '?';
  });

  constructor() {
    // close the mobile menu after navigating
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  protected resetDemoData(): void {
    // only reachable in mock mode: resolved lazily so the real app never creates the mock store
    this.injector.get(MockDatabase).reset();
    this.resetOpen.set(false);
    this.toasts.success('Demo data reset', 'Reloading with the original accounts and history.');
    setTimeout(() => window.location.reload(), 600);
  }
}
