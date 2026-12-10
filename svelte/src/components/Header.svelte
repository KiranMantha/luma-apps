<script lang="ts">
  import './Header.css';

  type MenuLink = {
    linkname: string;
    linkurl: string;
  };

  const { brandname, menu } = $props<{
    brandname: string;
    menu?: MenuLink[];
  }>();
</script>

<header>
  <p class="brandName">{brandname}</p>
  <nav>
    <ul>
      {#each menu ?? [] as item (item.linkurl)}
        <li><a href={item.linkurl}>{item.linkname}</a></li>
      {/each}
    </ul>
  </nav>
</header>
