<script lang="ts">
  import Link from './Link.svelte';

  type PriceTable = {
    headers: { id: string; label: string }[];
    rows: Record<string, string>[];
    caption?: string;
    footnote?: string;
  };

  const { pricetable, disclaimer, link } = $props<{
    id?: string;
    pricetable?: PriceTable;
    disclaimer?: string;
    link?: { label: string; url?: string };
  }>();
</script>

<section class="banner">
  {#if pricetable}
    <table>
      {#if pricetable.caption}
        <caption>{pricetable.caption}</caption>
      {/if}
      <thead>
        <tr>
          {#each pricetable.headers as header (header.id)}
            <th>{header.label}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each pricetable.rows as row, i (i)}
          <tr>
            {#each pricetable.headers as header (header.id)}
              <td>{row[header.id]}</td>
            {/each}
          </tr>
        {/each}
      </tbody>
      {#if pricetable.footnote}
        <tfoot>
          <tr>
            <td colspan={pricetable.headers.length}>{pricetable.footnote}</td>
          </tr>
        </tfoot>
      {/if}
    </table>
  {/if}

  {#if disclaimer}
    <div>{@html disclaimer}</div>
  {/if}

  {#if link}
    <Link label={link.label} url={link.url} />
  {/if}
</section>
