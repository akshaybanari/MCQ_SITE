import { QuestionForm } from "@/components/QuestionForm";

export default function NewQuestionPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">Add Question</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Create a new UPSC MCQ with 4 options and mandatory explanations.
        </p>
      </div>
      <QuestionForm mode="create" />
    </div>
  );
}
