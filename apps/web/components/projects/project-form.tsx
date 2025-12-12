"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
  Input,
  Textarea,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Badge,
  Separator,
} from "@repo/ui";
import { PlusIcon, Cross2Icon } from "@radix-ui/react-icons";
import {
  type CreateProjectRequest,
  type UpdateProjectRequest,
} from "@/lib/api/projects";
import { type Project } from "@repo/types";
import { useCreateProject, useUpdateProject } from "@/lib/hooks/use-projects";

const projectSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(200, "Name must be less than 200 characters"),
  description: z
    .string()
    .max(2000, "Description must be less than 2000 characters")
    .optional(),
  url: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  repoUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  demoUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  videoUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  status: z.enum(["ACTIVE", "COMPLETED", "ARCHIVED"]).optional(),
});

type ProjectFormData = z.infer<typeof projectSchema>;

interface ProjectFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
  mode: "create" | "edit";
}

const COMMON_LANGUAGES = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C++",
  "C#",
  "Go",
  "Rust",
  "PHP",
  "Ruby",
  "Swift",
  "Kotlin",
  "Dart",
  "HTML",
  "CSS",
  "SQL",
];

const COMMON_TECHNOLOGIES = [
  "React",
  "Next.js",
  "Vue.js",
  "Angular",
  "Node.js",
  "Express",
  "Django",
  "Flask",
  "Spring Boot",
  "Laravel",
  "Ruby on Rails",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "Docker",
  "Kubernetes",
  "AWS",
  "Vercel",
  "Netlify",
];

export function ProjectForm({
  open,
  onOpenChange,
  project,
  mode,
}: ProjectFormProps) {
  const [languages, setLanguages] = useState<string[]>([]);
  const [technologies, setTechnologies] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [newLanguage, setNewLanguage] = useState("");
  const [newTechnology, setNewTechnology] = useState("");
  const [newImage, setNewImage] = useState("");

  const createProject = useCreateProject();
  const updateProject = useUpdateProject();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    setValue,
  } = useForm<ProjectFormData>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      status: "ACTIVE",
    },
  });

  // Initialize form when project changes
  useEffect(() => {
    if (project && mode === "edit") {
      reset({
        name: project.name,
        description: project.description || "",
        url: project.url || "",
        repoUrl: project.repoUrl || "",
        demoUrl: project.demoUrl || "",
        videoUrl: project.videoUrl || "",
        status: project.status as "ACTIVE" | "COMPLETED" | "ARCHIVED",
      });
      setLanguages(project.languages || []);
      setTechnologies(project.technologies || []);
      setImages(project.images || []);
    } else {
      reset({
        name: "",
        description: "",
        url: "",
        repoUrl: "",
        demoUrl: "",
        videoUrl: "",
        status: "ACTIVE",
      });
      setLanguages([]);
      setTechnologies([]);
      setImages([]);
    }
  }, [project, mode, reset]);

  const onSubmit = async (data: ProjectFormData) => {
    try {
      const payload = {
        ...data,
        languages,
        technologies,
        images,
        // Convert empty strings to undefined
        description: data.description || undefined,
        url: data.url || undefined,
        repoUrl: data.repoUrl || undefined,
        demoUrl: data.demoUrl || undefined,
        videoUrl: data.videoUrl || undefined,
      };

      if (mode === "create") {
        await createProject.mutateAsync(payload as CreateProjectRequest);
      } else if (project) {
        await updateProject.mutateAsync({
          id: project.id,
          data: payload as UpdateProjectRequest,
        });
      }

      onOpenChange(false);
    } catch {
      // Error handling is done in the mutation hooks
    }
  };

  const addLanguage = (lang: string) => {
    if (lang && !languages.includes(lang)) {
      setLanguages([...languages, lang]);
      setNewLanguage("");
    }
  };

  const removeLanguage = (lang: string) => {
    setLanguages(languages.filter((l) => l !== lang));
  };

  const addTechnology = (tech: string) => {
    if (tech && !technologies.includes(tech)) {
      setTechnologies([...technologies, tech]);
      setNewTechnology("");
    }
  };

  const removeTechnology = (tech: string) => {
    setTechnologies(technologies.filter((t) => t !== tech));
  };

  const addImage = () => {
    if (newImage && !images.includes(newImage)) {
      setImages([...images, newImage]);
      setNewImage("");
    }
  };

  const removeImage = (img: string) => {
    setImages(images.filter((i) => i !== img));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-gray-900 border-gray-800">
        <DialogHeader>
          <DialogTitle className="text-white">
            {mode === "create" ? "Create New Project" : "Edit Project"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-white">
                Project Name *
              </Label>
              <Input
                id="name"
                {...register("name")}
                placeholder="My Awesome Project"
                className="bg-gray-800 border-gray-700 text-white"
              />
              {errors.name && (
                <p className="text-red-400 text-sm mt-1">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="description" className="text-white">
                Description
              </Label>
              <Textarea
                id="description"
                {...register("description")}
                placeholder="A brief description of your project..."
                rows={3}
                className="bg-gray-800 border-gray-700 text-white"
              />
              {errors.description && (
                <p className="text-red-400 text-sm mt-1">
                  {errors.description.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="status" className="text-white">
                Status
              </Label>
              <Select
                onValueChange={(value) =>
                  setValue(
                    "status",
                    value as "ACTIVE" | "COMPLETED" | "ARCHIVED",
                  )
                }
              >
                <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator className="bg-gray-700" />

          {/* URLs */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white">Links</h3>

            <div>
              <Label htmlFor="url" className="text-white">
                Live Demo URL
              </Label>
              <Input
                id="url"
                {...register("url")}
                placeholder="https://myproject.com"
                className="bg-gray-800 border-gray-700 text-white"
              />
              {errors.url && (
                <p className="text-red-400 text-sm mt-1">
                  {errors.url.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="repoUrl" className="text-white">
                Repository URL
              </Label>
              <Input
                id="repoUrl"
                {...register("repoUrl")}
                placeholder="https://github.com/username/repo"
                className="bg-gray-800 border-gray-700 text-white"
              />
              {errors.repoUrl && (
                <p className="text-red-400 text-sm mt-1">
                  {errors.repoUrl.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="demoUrl" className="text-white">
                Demo URL
              </Label>
              <Input
                id="demoUrl"
                {...register("demoUrl")}
                placeholder="https://demo.myproject.com"
                className="bg-gray-800 border-gray-700 text-white"
              />
              {errors.demoUrl && (
                <p className="text-red-400 text-sm mt-1">
                  {errors.demoUrl.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="videoUrl" className="text-white">
                Video Demo URL
              </Label>
              <Input
                id="videoUrl"
                {...register("videoUrl")}
                placeholder="https://youtube.com/watch?v=..."
                className="bg-gray-800 border-gray-700 text-white"
              />
              {errors.videoUrl && (
                <p className="text-red-400 text-sm mt-1">
                  {errors.videoUrl.message}
                </p>
              )}
            </div>
          </div>

          <Separator className="bg-gray-700" />

          {/* Languages */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white">
              Programming Languages
            </h3>

            <div className="flex gap-2">
              <Select onValueChange={addLanguage}>
                <SelectTrigger className="flex-1 bg-gray-800 border-gray-700 text-white">
                  <SelectValue placeholder="Select a language" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  {COMMON_LANGUAGES.filter(
                    (lang) => !languages.includes(lang),
                  ).map((lang) => (
                    <SelectItem key={lang} value={lang}>
                      {lang}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Input
                value={newLanguage}
                onChange={(e) => setNewLanguage(e.target.value)}
                placeholder="Or type custom..."
                className="flex-1 bg-gray-800 border-gray-700 text-white"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addLanguage(newLanguage);
                  }
                }}
              />

              <Button
                type="button"
                onClick={() => addLanguage(newLanguage)}
                disabled={!newLanguage}
              >
                <PlusIcon className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              {languages.map((lang) => (
                <Badge
                  key={lang}
                  variant="secondary"
                  className="bg-blue-500/10 text-blue-400"
                >
                  {lang}
                  <button
                    type="button"
                    onClick={() => removeLanguage(lang)}
                    className="ml-2 hover:text-red-400"
                  >
                    <Cross2Icon className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>

          {/* Technologies */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white">
              Technologies & Frameworks
            </h3>

            <div className="flex gap-2">
              <Select onValueChange={addTechnology}>
                <SelectTrigger className="flex-1 bg-gray-800 border-gray-700 text-white">
                  <SelectValue placeholder="Select a technology" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  {COMMON_TECHNOLOGIES.filter(
                    (tech) => !technologies.includes(tech),
                  ).map((tech) => (
                    <SelectItem key={tech} value={tech}>
                      {tech}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Input
                value={newTechnology}
                onChange={(e) => setNewTechnology(e.target.value)}
                placeholder="Or type custom..."
                className="flex-1 bg-gray-800 border-gray-700 text-white"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTechnology(newTechnology);
                  }
                }}
              />

              <Button
                type="button"
                onClick={() => addTechnology(newTechnology)}
                disabled={!newTechnology}
              >
                <PlusIcon className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              {technologies.map((tech) => (
                <Badge
                  key={tech}
                  variant="secondary"
                  className="bg-green-500/10 text-green-400"
                >
                  {tech}
                  <button
                    type="button"
                    onClick={() => removeTechnology(tech)}
                    className="ml-2 hover:text-red-400"
                  >
                    <Cross2Icon className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>

          {/* Images */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white">
              Screenshots & Images
            </h3>

            <div className="flex gap-2">
              <Input
                value={newImage}
                onChange={(e) => setNewImage(e.target.value)}
                placeholder="https://example.com/image.jpg"
                className="flex-1 bg-gray-800 border-gray-700 text-white"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addImage();
                  }
                }}
              />

              <Button type="button" onClick={addImage} disabled={!newImage}>
                <PlusIcon className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-2">
              {images.map((img, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 p-2 bg-gray-800 rounded"
                >
                  <span className="flex-1 text-sm text-gray-300 truncate">
                    {img}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeImage(img)}
                    className="text-red-400 hover:text-red-300"
                  >
                    <Cross2Icon className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="text-white border-white hover:bg-white hover:text-black"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : mode === "create"
                  ? "Create Project"
                  : "Update Project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
