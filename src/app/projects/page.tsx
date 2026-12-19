import type { Metadata } from "next";
import { pageAlternates } from "@/lib/seo";
import { ProjectRow } from "@/components/projects/project-row";
import { StackFilter } from "@/components/projects/stack-filter";
import { Container, Display, Mark } from "@/components/swiss/layout";
import { getProjects } from "@/lib/projects";

export const metadata: Metadata = {
  alternates: pageAlternates("/projects"),
  title: "Projects",
  description: "Selected projects and case studies.",
};

export default function ProjectsIndex() {
  const projects = getProjects();

  return (
    <Container>
      <Display className="pt-10 lg:pt-14">
        Projects
        <Mark />
      </Display>
      <StackFilter />
      <div className="mt-2">
        {projects.map((project) => (
          <ProjectRow key={project.slug} project={project} />
        ))}
      </div>
    </Container>
  );
}
