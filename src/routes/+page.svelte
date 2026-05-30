<script lang="ts">
  // Minimal platshållare för roten. Den riktiga landningssidan är framtida
  // arbete (se TODO.md, "Sidor & navigation"). Tills vidare skickar vi
  // besökaren vidare till inloggning/registrering.
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';

  onMount(() => {
    goto('/auth', { replaceState: true });
  });
</script>

<svelte:head>
  <title>Vårdtolken</title>
</svelte:head>

<main class="placeholder">
  <p>Tar dig vidare till Vårdtolken…</p>
  <p><a href="/auth">Fortsätt till inloggning</a></p>
</main>

<style>
  .placeholder {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    text-align: center;
    gap: 0.5rem;
    color: var(--muted);
  }
</style>
