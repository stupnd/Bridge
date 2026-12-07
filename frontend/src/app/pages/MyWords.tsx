/** Expand vocab: signs the wearer adds to their own vocabulary and teaches the glove. */
import { Page, PageHeader } from "../components/common";
import YourWords from "../components/YourWords";

export default function MyWords() {
  return (
    <Page width="max-w-5xl">
      <PageHeader
        title="Expand your vocabulary"
        description="Add signs the glove doesn't know yet. Record a couple of takes of each and Live will recognize them."
      />
      <YourWords />
    </Page>
  );
}
