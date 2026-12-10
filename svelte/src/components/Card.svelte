<script lang="ts">
  import './Card.css';

  const { image, title, description } = $props<{
    image?: { url: string };
    title: string;
    description: string;
  }>();
</script>

<div class="card">
  {#if image}
    <img src={image.url} alt="Card image" class="card-image" />
  {/if}
  <div class="card-body">
    <h3 class="card-title">{title}</h3>
    <p class="card-description">{description}</p>
  </div>
</div>
