<script lang="ts">
  // Delad app-skal för de inloggade vyerna (översätt, arkiv, samtal, konto).
  // Ligger i route-gruppen (app), så /auth, /preview och landningssidan får INTE
  // den här navigeringen. Route-grupper påverkar inte URL:erna – skyddet i
  // hooks.server.ts och alla länkar fungerar oförändrat.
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

<div class="app">
  <header class="nav">
    <a class="brand" href="/oversatt">Vårdtolken</a>

    <nav class="links" aria-label="Huvudmeny">
      {#each links as l (l.href)}
        {@const active = isActive(l.href, $page.url.pathname)}
        <a href={l.href} class:active aria-current={active ? 'page' : undefined}>{l.label}</a>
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

  .nav {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: var(--space-4);
    flex-wrap: wrap;
    padding: var(--space-3) var(--space-4);
    background: var(--bg);
    border-bottom: 1px solid var(--hairline);
  }

  .brand {
    font-family: var(--font-display);
    font-weight: var(--text-medium);
    font-size: 1.4rem;
    color: var(--ink);
    text-decoration: none;
    letter-spacing: 0.01em;
  }

  .links {
    display: flex;
    gap: var(--space-4);
    flex: 1;
    flex-wrap: wrap;
  }
  .links a {
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--muted);
    text-decoration: none;
    padding: 0.25rem 0;
    border-bottom: 2px solid transparent;
    transition: color 0.15s, border-color 0.15s;
  }
  .links a:hover { color: var(--ink); }
  .links a.active {
    color: var(--ink);
    border-bottom-color: var(--accent-strong);
  }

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

  @media (max-width: 560px) {
    .nav { gap: var(--space-3); }
    .brand { width: 100%; }
    .links { order: 2; flex-basis: 100%; }
  }
</style>
