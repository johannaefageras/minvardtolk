<script lang="ts">
  // Delad app-skal för de inloggade vyerna (översätt, arkiv, samtal, konto).
  // Ligger i route-gruppen (app), så /auth, /preview och landningssidan får INTE
  // den här navigeringen. Route-grupper påverkar inte URL:erna – skyddet i
  // hooks.server.ts och alla länkar fungerar oförändrat.
  //
  // Navigeringen är ett kompakt, numrerat index på en rad: serif-ordmärke till
  // vänster, länkarna som mono-poster med löpnummer (01·ÖVERSÄTT). En tunn
  // terrakottaregel ligger längst upp; aktiv länk får en fylld terrakottamarkör.
  // Terrakotta = handlings-/navigeringsregistret; koppar är reserverat för
  // trygghetsytor (chattsvar, besked).
  import { page } from '$app/stores';

  let { children } = $props();

  const links = [
    { href: '/oversatt', label: 'Översätt' },
    { href: '/arkiv', label: 'Arkiv' },
    { href: '/chatt', label: 'Samtal' },
    { href: '/konto', label: 'Konto' }
  ];

  function isActive(href: string, path: string): boolean {
    return path === href || path.startsWith(href + '/');
  }
</script>

<div class="app" class:chatDetail={$page.url.pathname.startsWith('/chatt/')}>
  <header class="nav">
    <a class="brand" href="/oversatt">Vårdtolken</a>

    <nav class="links" aria-label="Huvudmeny">
      {#each links as l, i (l.href)}
        {@const active = isActive(l.href, $page.url.pathname)}
        <a href={l.href} class:active aria-current={active ? 'page' : undefined}>
          <span class="idx">{String(i + 1).padStart(2, '0')}</span>
          <span class="lbl">{l.label}</span>
        </a>
      {/each}
    </nav>

    <form class="out" method="POST" action="/konto?/signOut">
      <button type="submit">Logga ut</button>
    </form>
  </header>

  <main class="content">
    {@render children()}
  </main>
</div>

<style>
  .app { min-height: 100dvh; display: flex; flex-direction: column; }
  .app.chatDetail { height: 100dvh; min-height: 0; overflow: hidden; }

  /* --- Navigering: kompakt, numrerat index på en rad ----------------------
     Sticky så menyn alltid är nåbar. En tunn terrakottaregel längst upp ger
     en redaktionell accent utan att ta plats. */
  .nav {
    position: sticky;
    top: 0;
    z-index: 10;
    flex-shrink: 0;
    display: flex;
    align-items: baseline;
    gap: var(--space-4);
    flex-wrap: wrap;
    padding: var(--space-3) var(--space-5);
    background: var(--surface);
    border-top: 2px solid var(--accent-strong);
    border-bottom: 1px solid var(--hairline);
  }

  .brand {
    font-family: var(--font-display);
    font-weight: var(--text-medium);
    font-size: clamp(1.5rem, 3vw, 1.9rem);
    line-height: var(--leading-tight);
    letter-spacing: -0.005em;
    color: var(--ink);
    text-decoration: none;
  }

  /* --- Länkar (numrerat index) ------------------------------------------- */
  .links {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: var(--space-4);
    margin-left: var(--space-2);
  }
  .links a {
    display: inline-flex;
    align-items: baseline;
    gap: 0.45rem;
    font-family: var(--font-mono);
    font-weight: var(--text-medium);
    font-size: 0.75rem;
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--muted);
    text-decoration: none;
    /* Länktexten ligger på brandens baslinje (nav: align-items: baseline).
       Understrykningen ska däremot ligga längst ned, ovanpå navbarens hårlinje.
       padding-bottom skjuter ned kanten; lika stor negativ margin tar bort den
       ur radhöjden så raden fortfarande bestäms av branden. Justera --tab-drop
       om strecket inte ligger exakt på hårlinjen. */
    --tab-drop: 1.1rem;
    padding-bottom: var(--tab-drop);
    margin-bottom: calc(-1 * var(--tab-drop));
    border-bottom: 3px solid transparent;
    transition: color 0.15s, border-color 0.15s;
  }
  .idx {
    font-size: 0.65rem;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    transition: color 0.15s;
  }
  .links a:hover { color: var(--ink); }
  .links a:hover .idx { color: var(--accent-ink); }
  .links a.active {
    color: var(--ink);
    border-bottom-color: var(--accent-strong);
  }
  .links a.active .idx { color: var(--accent-ink); }

  /* --- Logga ut ----------------------------------------------------------- */
  /* Knappen följer inte baslinjen – håll den lodrätt centrerad i raden. */
  .out { align-self: center; }
  .out button {
    border: 1px solid var(--hairline);
    background: transparent;
    color: var(--muted);
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 0.4rem 0.9rem;
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: color 0.15s, border-color 0.15s;
  }
  .out button:hover { color: var(--ink); border-color: var(--muted); }

  .content { flex: 1; }
  .chatDetail .content { min-height: 0; overflow: hidden; }

  @media (max-width: 900px) {
    .nav {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--space-2) var(--space-3);
      padding: var(--space-2) var(--space-3);
    }
    .links {
      grid-column: 1 / -1;
      grid-row: 2;
      flex-wrap: nowrap;
      gap: var(--space-3);
      margin-left: 0;
    }
    .links a { --tab-drop: 0.65rem; }
    .out {
      grid-column: 2;
      grid-row: 1;
    }
  }

  @media (max-width: 440px) {
    .links {
      justify-content: space-between;
      gap: var(--space-1);
    }
    .links a {
      --tab-drop: 0.6rem;
      font-size: var(--size-label);
      letter-spacing: 0.16em;
    }
    .idx { display: none; }
  }
</style>
