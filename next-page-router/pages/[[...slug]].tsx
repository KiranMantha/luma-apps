import type { GetServerSideProps, InferGetServerSidePropsType } from 'next';
import { fetchPageBySlug, type ComponentData } from '../lib/luma-core';
import { PageEditor } from '../lib/luma-preview';
import { PagePreview } from '../lib/PagePreview';

const HOME_SLUG = process.env.LUMA_HOME_SLUG ?? 'en/home';

type PageProps = { editMode: true } | { editMode: false; components: ComponentData[] };

export const getServerSideProps: GetServerSideProps<PageProps> = async ({ params, query }) => {
  if (query.mode === 'edit') return { props: { editMode: true } };

  const slug = params?.slug ? (params.slug as string[]).join('/') : HOME_SLUG;
  try {
    const model = await fetchPageBySlug(slug);
    return { props: { editMode: false, components: model.components } };
  } catch {
    return { notFound: true };
  }
};

export default function Page(props: InferGetServerSidePropsType<typeof getServerSideProps>) {
  if (props.editMode) return <PageEditor />;
  return <PagePreview components={props.components} />;
}
