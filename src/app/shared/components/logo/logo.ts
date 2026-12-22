import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

/**
 * The brand mark: a bank facade inside a shield, on a green tile.
 * Same drawing as public/favicon.svg; keep the two in step.
 */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'logo', '[style.width.px]': 'size()', '[style.height.px]': 'size()' },
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
    }
    svg {
      width: 100%;
      height: 100%;
      filter: drop-shadow(0 4px 10px rgb(13 122 85 / 35%));
    }
  `,
  template: `
    <svg
      viewBox="0 0 40 40"
      focusable="false"
      [attr.role]="label() ? 'img' : null"
      [attr.aria-label]="label() || null"
      [attr.aria-hidden]="label() ? null : 'true'"
    >
      <defs>
        <linearGradient
          [attr.id]="gradientId"
          x1="0"
          y1="0"
          x2="40"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stop-color="#16a571" />
          <stop offset="1" stop-color="#0a5c40" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" [attr.fill]="'url(#' + gradientId + ')'" />
      <path
        d="M20 7.5 29.5 11v7.6c0 6.3-4 11-9.5 13.9-5.5-2.9-9.5-7.6-9.5-13.9V11z"
        fill="#fff"
        fill-opacity="0.14"
        stroke="#fff"
        stroke-width="1.7"
        stroke-linejoin="round"
      />
      <path d="M14.6 17.6 20 14.2l5.4 3.4z" fill="#fff" />
      <rect x="15.4" y="18.7" width="1.7" height="5.6" rx="0.4" fill="#fff" />
      <rect x="19.15" y="18.7" width="1.7" height="5.6" rx="0.4" fill="#fff" />
      <rect x="22.9" y="18.7" width="1.7" height="5.6" rx="0.4" fill="#fff" />
      <rect x="14.6" y="25.1" width="10.8" height="1.7" rx="0.5" fill="#fff" />
    </svg>
  `,
})
export class Logo {
  readonly size = input(36);
  /** Accessible name. Empty when the brand name is written next to the logo. */
  readonly label = input('Banking System');

  protected readonly gradientId = `logo-gradient-${nextId++}`;
}
