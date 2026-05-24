import React from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AuthGate from './components/AuthGate';
import CaseSelector from './components/CaseSelector';
import SimulationRoom from './components/SimulationRoom';
import Scorecard from './components/Scorecard';
import EducatorGate from './components/shared/EducatorGate';
import CaseDevDashboard from './components/CaseDev/CaseDevDashboard';
import CreationModeSelector from './components/CaseDev/CreationModeSelector';
import CaseFormEditor from './components/CaseDev/CaseFormEditor';
import TemplateUpload from './components/CaseDev/TemplateUpload';
import AIGuidedBuilder from './components/CaseDev/AIGuidedBuilder';
import AssetLibrary from './components/CaseDev/AssetLibrary';
import CasePreview from './components/CaseDev/CasePreview';
import ScenarioList from './components/ScenarioAuthor/ScenarioList';
import ScenarioAuthor from './components/ScenarioAuthor';
import StudentScenarioSelect from './components/StudentScenarioSelect';

/**
 * App — Root component with hash router for Firebase Hosting compatibility.
 * AuthGate ensures user is signed in before rendering any route.
 */
export default function App() {
  return (
    <AuthGate>
      <HashRouter>
        <Routes>
          {/* Student routes */}
          <Route path="/" element={<CaseSelector />} />
          <Route path="/scenarios" element={<StudentScenarioSelect />} />
          <Route path="/session/:caseId" element={<SimulationRoom />} />
          <Route path="/scorecard/:sessionId" element={<Scorecard />} />

          {/* Case Developer Platform (educator/admin only) */}
          <Route path="/dev" element={<EducatorGate><CaseDevDashboard /></EducatorGate>} />
          <Route path="/dev/new" element={<EducatorGate><CreationModeSelector /></EducatorGate>} />
          <Route path="/dev/new/template" element={<EducatorGate><TemplateUpload /></EducatorGate>} />
          <Route path="/dev/new/ai" element={<EducatorGate><AIGuidedBuilder /></EducatorGate>} />
          <Route path="/dev/new/form" element={<EducatorGate><CaseFormEditor /></EducatorGate>} />
          <Route path="/dev/edit/:caseId" element={<EducatorGate><CaseFormEditor /></EducatorGate>} />
          <Route path="/dev/preview/:caseId" element={<EducatorGate><CasePreview /></EducatorGate>} />
          <Route path="/dev/assets" element={<EducatorGate><AssetLibrary /></EducatorGate>} />

          {/* UME Scenario authoring */}
          <Route path="/dev/scenarios" element={<EducatorGate><ScenarioList /></EducatorGate>} />
          <Route path="/dev/scenario/new" element={<EducatorGate><ScenarioAuthor /></EducatorGate>} />
          <Route path="/dev/scenario/:scenarioId/edit" element={<EducatorGate><ScenarioAuthor /></EducatorGate>} />
        </Routes>
      </HashRouter>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#1f2937',
            color: '#f3f4f6',
            border: '1px solid #374151',
          },
        }}
      />
    </AuthGate>
  );
}
