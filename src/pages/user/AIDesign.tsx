import React, { useState } from 'react';
import { Palette, Sparkles, Wand2, RefreshCw, Download, Heart, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCard, AnimatedCardContent, AnimatedCardHeader, AnimatedCardTitle } from '@/components/ui/AnimatedCard';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import dressPreview from '@/assets/dress-preview.png';
import fabricPattern from '@/assets/fabric-pattern.png';

/**
 * AIDesign - Page for creating AI-generated dress designs
 */
const AIDesign: React.FC = () => {
  const navigate = useNavigate();
  const [selectedStyle, setSelectedStyle] = useState('traditional');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedDesigns, setGeneratedDesigns] = useState<string[]>([]);

  const styles = [
    { id: 'fusion', label: 'Shirt Plazo', image: '/images/plzo.jpg', minLength: 5 },
    { id: 'bridal', label: 'Frock', image: '/images/frock.PNG', minLength: 3 },
    { id: 'casual', label: 'Simple Kurta', image: '/images/K.png', minLength: 2.5 },
    { id: 'anarkali', label: 'Anarkali', image: '/images/angrapkha.jpg', minLength: 4.5 },
    { id: 'lehenga', label: 'Lehenga', image: '/images/lengha.PNG', minLength: 6 },
    { id: 'salwar', label: 'Salwar Kameez', image: '/images/shalwarkamez.jpg', minLength: 4 },
  ];
  const handleGenerate = async () => {
    setIsGenerating(true);
    await new Promise(resolve => setTimeout(resolve, 2500));
    setGeneratedDesigns([dressPreview, dressPreview, dressPreview, dressPreview]);
    setIsGenerating(false);
  };

  return (
    <div className="relative min-h-screen bg-[#8B1538] overflow-hidden">
      <AnimatedBackground />
      
      <div className="space-y-8 relative z-10 p-6 md:p-12">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-4 mb-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => navigate('/dashboard/studio')}
              className="gap-2 text-white/90 hover:text-[#D4A017]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Studio
            </Button>
          </div>
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-3 text-white">
            <motion.div animate={{ rotateY: [0, 360] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}>
              <Palette className="w-8 h-8 text-[#D4A017]" />
            </motion.div>
            AI Design Studio
          </h1>
          <p className="text-white/70">Transform your fabric into stunning dress designs</p>
        </motion.div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Controls */}
          <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
            <AnimatedCard variant="glass" hoverEffect="glow" className="lg:col-span-1">
              <AnimatedCardHeader>
                <AnimatedCardTitle className="text-[#A31D45] flex items-center gap-2">
                  <Wand2 className="w-5 h-5 text-[#D4A017]" />
                  Design Settings
                </AnimatedCardTitle>
              </AnimatedCardHeader>
              <AnimatedCardContent className="space-y-6">
                {/* Selected Fabric */}
                <div>
                  <p className="text-sm font-bold mb-2 text-white">Selected Fabric</p>
                  <div className="relative rounded-xl overflow-hidden border-2 border-white/20">
                    <img
                      src={fabricPattern}
                      alt="Selected fabric"
                      className="w-full h-32 object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                    <p className="absolute bottom-2 left-2 text-sm text-white font-bold">
                      Silk Chiffon - Pastel Pink
                    </p>
                  </div>
                </div>

                {/* Style Selection */}
                <div>
                  <p className="text-sm font-bold mb-3 text-white">Choose Style</p>
                  <div className="grid grid-cols-2 gap-2">
                    {styles.map((style) => (
                      <motion.button
                        key={style.id}
                        whileHover={{ scale: 1.05, y: -2 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setSelectedStyle(style.id)}
                        className={`
                          p-3 rounded-xl border-2 transition-all duration-300 text-left overflow-hidden bg-white/50
                          ${selectedStyle === style.id
                            ? 'border-[#D4A017] shadow-lg shadow-[#D4A017]/20 ring-2 ring-[#D4A017]/50'
                            : 'border-white/30 hover:border-[#D4A017]/50'
                          }
                        `}
                      >
                        <img 
                          src={style.image} 
                          alt={style.label}
                          className="w-full h-20 object-cover rounded-lg mb-2"
                        />
                        <span className={`text-sm font-bold block ${selectedStyle === style.id ? 'text-white' : 'text-white/70'}`}>{style.label}</span>
                        <AnimatePresence>
                          {selectedStyle === style.id && (
                            <motion.div 
                              initial={{ scale: 0 }} 
                              animate={{ scale: 1 }} 
                              exit={{ scale: 0 }} 
                              className="mt-1 flex items-center justify-center"
                            >
                              <Sparkles className="w-3 h-3 text-[#D4A017]" />
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Generate Button */}
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    className="w-full bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-white font-bold"
                    onClick={handleGenerate}
                    disabled={isGenerating}
                  >
                    {isGenerating ? (
                      <motion.span animate={{ opacity: [1, 0.5, 1] }} transition={{ duration: 1, repeat: Infinity }} className="flex items-center justify-center">
                        <RefreshCw className="w-5 h-5 mr-2 animate-spin" />
                        Generating Magic...
                      </motion.span>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5 mr-2" />
                        Generate Designs
                      </>
                    )}
                  </Button>
                </motion.div>
              </AnimatedCardContent>
            </AnimatedCard>
          </motion.div>

          {/* Generated Designs */}
          <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-white">Generated Designs</h2>
              {generatedDesigns.length > 0 && (
                <Button variant="outline" size="sm" className="border-white/30 text-white hover:bg-white/10">
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Regenerate
                </Button>
              )}
            </div>

            {generatedDesigns.length > 0 ? (
              <div className="grid sm:grid-cols-2 gap-4">
                {generatedDesigns.map((design, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <AnimatedCard variant="glass" hoverEffect="lift" className="overflow-hidden">
                      <div className="relative group">
                        <img
                          src={design}
                          alt={`Design ${index + 1}`}
                          className="w-full h-64 object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                        <div className="absolute bottom-4 left-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-4 group-hover:translate-y-0">
                          <Button variant="glass" size="sm" className="flex-1 border-white/30 text-white">
                            <Heart className="w-4 h-4 mr-1" />
                            Save
                          </Button>
                          <Button size="sm" className="flex-1 bg-gradient-to-r from-[#D4A017] to-[#E6B31E] text-white font-bold">
                            <Download className="w-4 h-4 mr-1" />
                            Export
                          </Button>
                        </div>
                      </div>
                      <div className="p-4">
                        <p className="font-bold text-white">Design #{index + 1}</p>
                        <p className="text-sm text-white/70 capitalize font-bold">{selectedStyle} Style</p>
                      </div>
                    </AnimatedCard>
                  </motion.div>
                ))}
              </div>
            ) : (
              <AnimatedCard variant="glass" className="flex flex-col items-center justify-center py-16">
                <motion.div animate={{ y: [0, -15, 0], rotateY: [0, 180, 360] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#D4A017]/20 to-[#A31D45]/20 flex items-center justify-center mb-4">
                    <Sparkles className="w-12 h-12 text-[#D4A017]" />
                  </div>
                </motion.div>
                <p className="text-lg font-bold mb-2 text-white">No designs yet</p>
                <p className="text-white/70 text-center max-w-md">
                  Select a style and click "Generate Designs" to see AI-created dresses based on your fabric
                </p>
              </AnimatedCard>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default AIDesign;
