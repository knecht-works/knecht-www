<script setup lang="ts">
const stats = useGithubStats()
const version = computed(() => stats.value.version)
</script>

<template>
  <UButton
    :to="`${GITHUB_REPO_URL}/releases/latest`"
    target="_blank"
    :label="version ?? ''"
    :aria-label="version ? `Aktuelles Release ${version}` : undefined"
    :aria-hidden="!version"
    :tabindex="version ? undefined : -1"
    color="neutral"
    variant="subtle"
    size="xs"
    class="min-w-[calc(7ch+1.25rem)] rounded-full px-2.5 font-mono text-muted transition-opacity duration-300"
    :class="version ? 'opacity-100' : 'opacity-0'"
  />
</template>
