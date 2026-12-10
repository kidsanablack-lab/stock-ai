import Link from "next/link";
import { getTopic, type LearnTopic } from "@/lib/portfolio-lab/learn";
import "./portfolio-lab-learn-page.css";

/** A short row of links to the Learn page, placed where the topic is relevant. */
export default function LearnMore({ topicIds }: { topicIds: string[] }) {
  const topics = topicIds
    .map((id) => getTopic(id))
    .filter((topic): topic is LearnTopic => Boolean(topic));

  if (topics.length === 0) return null;

  return (
    <p className="pl-learn-more">
      <i className="ti ti-books" aria-hidden="true" />
      <span>Learn more:</span>
      {topics.map((topic) => (
        <Link key={topic.id} href={`/portfolio-lab/learn#learn-${topic.id}`}>
          {topic.title}
        </Link>
      ))}
    </p>
  );
}