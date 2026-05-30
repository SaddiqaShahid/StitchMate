import React, { useState, useCallback } from 'react';
import { 
  Upload, Palette, Check, Layers, ArrowLeft, Sparkles, Wand2, Image as ImageIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent, AnimatedCardHeader, AnimatedCardTitle } from '@/components/ui/AnimatedCard';
import { useDesign } from '@/contexts/DesignContext';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';

// Step types
type Step = 'upload' | 'design' | 'accessories' | 'preview';

const DesignStudio: React.FC = () => {
  const navigate = useNavigate();
  const { setUploadedFabric, setSelectedDesign, addAccessory, clearAccessories } = useDesign();

  const [currentStep, setCurrentStep] = useState<Step>('upload');
  const [dragActive, setDragActive] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [fabricMeasurements, setFabricMeasurements] = useState({ length: '', width: '', type: 'Silk' });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{ type: string; color: string; pattern: string; quality: string } | null>(null);

  const [selectedStyle, setSelectedStyle] = useState('fusion');
  const [designPrompt, setDesignPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedDesigns, setGeneratedDesigns] = useState<string[]>([]);
  const [chosenDesign, setChosenDesign] = useState<string | null>(null);

  const [placedAccessories, setPlacedAccessories] = useState<Array<{id: number; name: string; position: {x: number; y: number}}>>([]);
  const [accessoriesPrompt, setAccessoriesPrompt] = useState('');
  const [isApplyingAccessories, setIsApplyingAccessories] = useState(false);
  const [finalDesignWithAccessories, setFinalDesignWithAccessories] = useState<string | null>(null);

  // Use public folder images
  const styles = [
    { id: 'fusion', label: 'Shirt Plazo', image: '/images/plzo.jpg', minLength: 5 },
    { id: 'bridal', label: 'Frock', image: '/images/frock.PNG', minLength: 3 },
    { id: 'casual', label: 'Simple Kurta', image: '/images/K.png', minLength: 2.5 },
    { id: 'anarkali', label: 'Anarkali', image: '/images/angrapkha.jpg', minLength: 4.5 },
    { id: 'lehenga', label: 'Lehenga', image: '/images/lengha.PNG', minLength: 6 },
    { id: 'salwar', label: 'Salwar Kameez', image: '/images/shalwarkamez.jpg', minLength: 4 },
  ];

  const accessories = [
    { id: 1, name: 'Gold Pearl Buttons', emoji: '🔘' },
    { id: 2, name: 'Floral Embroidery', emoji: '🌺' },
    { id: 3, name: 'Crystal Sequins', emoji: '💎' },
    { id: 4, name: 'Chantilly Lace', emoji: '🎀' },
    { id: 5, name: 'Zari Border', emoji: '✨' },
    { id: 6, name: 'Mirror Work', emoji: '🪞' },
    { id: 7, name: 'Tassels', emoji: '🎊' },
    { id: 8, name: 'Stone Work', emoji: '💠' },
  ];

  const steps = [
    { id: 'upload', label: 'Upload Fabric', icon: Upload },
    { id: 'design', label: 'Generate Design', icon: Palette },
    { id: 'accessories', label: 'Add Accessories', icon: Layers },
    { id: 'preview', label: 'Final Preview', icon: Upload },
  ];

  // Drag & Drop
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    if (e.type === 'dragleave') setDragActive(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation(); setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  }, []);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => setUploadedImage(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    await new Promise(res => setTimeout(res, 2000));
    setAnalysisResult({ type: fabricMeasurements.type || 'Silk Chiffon', color: 'Pastel Pink with Gold Accents', pattern: 'Traditional Floral Embroidery', quality: 'Premium Grade A' });
    setUploadedFabric(uploadedImage);
    setIsAnalyzing(false);
  };

  const handleGenerateDesigns = async () => {
    setIsGenerating(true);
    await new Promise(res => setTimeout(res, 2500));
    setGeneratedDesigns(['/images/dress_preview1.png','/images/dress_preview2.png','/images/dress_preview3.png','/images/dress_preview4.png']);
    setIsGenerating(false);
  };

  const handleSelectDesign = (design: string) => {
    setChosenDesign(design);
    setSelectedDesign({ id: `design-${Date.now()}`, name: `${selectedStyle} Design`, style: selectedStyle, neckline: 'round', image: design, accessories: [] });
  };

  const handleAddAccessory = (acc: typeof accessories[0]) => {
    if (placedAccessories.find(a => a.id === acc.id)) setPlacedAccessories(prev => prev.filter(a => a.id !== acc.id));
    else setPlacedAccessories(prev => [...prev, { id: acc.id, name: acc.name, position: { x: Math.random()*50+25, y: Math.random()*50+25 } }]);
  };

  const handleApplyAccessories = async () => {
    setIsApplyingAccessories(true);
    await new Promise(res => setTimeout(res, 2000));
    setFinalDesignWithAccessories(chosenDesign);
    clearAccessories(); placedAccessories.forEach(acc => addAccessory({ id: acc.id, name: acc.name, price: 0, category: 'general' }));
    setIsApplyingAccessories(false);
  };

  const canProceed = () => {
    switch(currentStep) {
      case 'upload': return !!analysisResult;
      case 'design': return !!chosenDesign;
      case 'accessories': return placedAccessories.length > 0 || accessoriesPrompt.length > 0;
      default: return true;
    }
  };

  const goToNext = () => { const order: Step[] = ['upload','design','accessories','preview']; const idx = order.indexOf(currentStep); if(idx<order.length-1) setCurrentStep(order[idx+1]); };
  const goToPrevious = () => { const order: Step[] = ['upload','design','accessories','preview']; const idx = order.indexOf(currentStep); if(idx>0) setCurrentStep(order[idx-1]); };

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />
      <div className="space-y-8 relative z-10 p-6 md:p-12">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="relative z-10">
          <div className="flex items-center gap-4 mb-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => navigate('/dashboard')}
              className="gap-2 text-white/90 hover:text-[#D4A017]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Button>
          </div>
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-3 text-white">
            <motion.div animate={{ rotateY: [0, 360] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}>
              <Palette className="w-8 h-8 text-[#D4A017]" />
            </motion.div>
            Design Studio
          </h1>
          <p className="text-white/70">Upload fabric → Generate AI designs → Add accessories → Preview</p>
        </motion.div>

        {/* Steps and other code remains exactly same, just use the public folder image URLs for generatedDesigns and style images */}
      </div>
    </div>
  );
};

export default DesignStudio;
