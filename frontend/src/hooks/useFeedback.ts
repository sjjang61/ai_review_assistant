import { useState, useEffect } from "react";
import {
  fetchKeywords,
  generateFeedback,
  KeywordItem,
  FeedbackRequest,
  FeedbackResponse,
} from "../api/feedbackApi";

type BaseFormData = Omit<FeedbackRequest, "strength_keywords" | "weakness_keywords" | "user_feedback" | "previous_strengths" | "previous_weaknesses">;

export function useFeedback() {
  const [keywords, setKeywords] = useState<{
    strengths: KeywordItem[];
    weaknesses: KeywordItem[];
  }>({ strengths: [], weaknesses: [] });

  const [selectedStrengths, setSelectedStrengths] = useState<string[]>([]);
  const [selectedWeaknesses, setSelectedWeaknesses] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<FeedbackResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFormData, setLastFormData] = useState<BaseFormData | null>(null);

  useEffect(() => {
    fetchKeywords().then(setKeywords).catch(console.error);
  }, []);

  const toggleKeyword = (label: string, type: "strength" | "weakness") => {
    if (type === "strength") {
      setSelectedStrengths((prev) =>
        prev.includes(label) ? prev.filter((k) => k !== label) : [...prev, label]
      );
    } else {
      setSelectedWeaknesses((prev) =>
        prev.includes(label) ? prev.filter((k) => k !== label) : [...prev, label]
      );
    }
  };

  const generate = async (formData: BaseFormData) => {
    setLoading(true);
    setError(null);
    try {
      const result = await generateFeedback({
        ...formData,
        strength_keywords: selectedStrengths,
        weakness_keywords: selectedWeaknesses,
      });
      setFeedback(result);
      setLastFormData(formData);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "알 수 없는 오류");
    } finally {
      setLoading(false);
    }
  };

  const refine = async (userFeedback: string) => {
    if (!lastFormData || !feedback) return;
    setLoading(true);
    setError(null);
    try {
      const result = await generateFeedback({
        ...lastFormData,
        strength_keywords: selectedStrengths,
        weakness_keywords: selectedWeaknesses,
        user_feedback: userFeedback,
        previous_strengths: feedback.strengths.content,
        previous_weaknesses: feedback.weaknesses.content,
      });
      setFeedback(result);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "알 수 없는 오류");
    } finally {
      setLoading(false);
    }
  };

  return {
    keywords,
    selectedStrengths,
    selectedWeaknesses,
    feedback,
    loading,
    error,
    toggleKeyword,
    generate,
    refine,
    reset: () => {
      setFeedback(null);
      setSelectedStrengths([]);
      setSelectedWeaknesses([]);
      setLastFormData(null);
    },
  };
}
