<script lang="ts">
  import MetaGame from './MetaGame.svelte';
  import AdminGame from './AdminGame.svelte';
  const admin = new URLSearchParams(location.search).get('admin') === '1';
</script>

{#if admin}<AdminGame />{:else}<MetaGame />{/if}
