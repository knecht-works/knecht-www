<script setup lang="ts">
const { data: updates } = await useHomeUpdates()
</script>

<template>
  <section
    id="updates"
  >
    <div class="container pt-default ">
      <AppSectionHeading
        :title="$t('updates.title')"
        :text="$t('updates.description')"
      />

      <ol class="col-span-full border-t border-default mt-8">
        <li
          v-for="update in updates"
          :key="update.id"
          class="border-b border-default"
        >
          <AppUpdateItem :update="update" />
        </li>
      </ol>

      <div class="col-span-full mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
        <UButton
          :label="$t('updates.all')"
          color="neutral"
          variant="subtle"
          size="lg"
          :to="$localePath('/updates')"
        />
      </div>
    </div>
  </section>
</template>
