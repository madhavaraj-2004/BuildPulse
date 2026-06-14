import React, { useState, useContext, useRef, useEffect } from "react";
import { ProjectContext } from "../../context/ProjectContext";
import apiClient from "../../api/client";
import "./AdvisorChat.css";

const AdvisorChat = () => {
  const { activeProject } = useContext(ProjectContext);
  
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: "advisor",
      text: "Hello! I am your AI Construction Advisor. Ask me anything about this project's schedule delays, material levels, or labor productivity.",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeContext, setActiveContext] = useState(null);
  const [showContext, setShowContext] = useState(false);

  const messagesEndRef = useRef(null);

  const suggestedQuestions = [
    "Why is Tower A behind schedule?",
    "What's the biggest cost risk?",
    "Which team needs attention?"
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) scrollToBottom();
  }, [messages, isOpen]);

  const handleSend = async (textToSend) => {
    if (!textToSend.trim() || !activeProject) return;
    
    // Add user message
    const userMsg = {
      sender: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    
    setMessages(prev => [...prev, userMsg]);
    setInputValue("");
    setLoading(true);
    setShowContext(false);

    try {
      const response = await apiClient.post(`/advisor/${activeProject._id}/ask`, {
        question: textToSend
      });
      
      const { answer, context_snapshot } = response.data;
      
      setMessages(prev => [...prev, {
        sender: "advisor",
        text: answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
      setActiveContext(context_snapshot);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, {
        sender: "advisor",
        text: "Sorry, I encountered an error pulling live telemetry context from the site database.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="scip-advisor-wrapper">
      
      {/* Floating Toggle Button */}
      <button onClick={() => setIsOpen(!isOpen)} className={`scip-advisor-toggle ${isOpen ? "active" : ""}`}>
        {/* Hard Hat SVG */}
        <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
          <path d="M12 2s-8 3-8 8v4c0 3.31 2.69 6 6 6h4c3.31 0 6-2.69 6-6v-4c0-5-8-8-8-8zm4 12h-8v-2h8v2zm0-4h-8V8h8v2z"/>
          <path d="M2 13h2v2H2zM20 13h2v2h-2z" />
        </svg>
        {loading && <div className="toggle-loading-indicator" />}
      </button>

      {/* Chat window overlay */}
      {isOpen && (
        <div className="scip-advisor-window animate-slide-up">
          <div className="advisor-window-header">
            <div className="header-title">
              <span className="bullet-online" />
              <h4>AI Construction Advisor</h4>
            </div>
            <button onClick={() => setIsOpen(false)} className="close-window-btn">×</button>
          </div>

          {/* Messages Feed */}
          <div className="advisor-messages-container">
            {messages.map((msg, idx) => (
              <div key={idx} className={`advisor-message-wrapper advisor-message-wrapper--${msg.sender}`}>
                <div className={`advisor-message-bubble bubble--${msg.sender}`}>
                  <p>{msg.text}</p>
                  <span className="msg-time">{msg.timestamp}</span>
                </div>
              </div>
            ))}
            
            {loading && (
              <div className="advisor-message-wrapper advisor-message-wrapper--advisor">
                <div className="advisor-message-bubble bubble--advisor loading-bubble">
                  <div className="typing-dots">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Questions */}
          {!loading && (
            <div className="suggested-questions-row">
              {suggestedQuestions.map((q, idx) => (
                <button key={idx} onClick={() => handleSend(q)} className="suggested-q-btn">
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Context Used block */}
          {activeContext && (
            <div className="advisor-context-used-block">
              <button 
                onClick={() => setShowContext(!showContext)} 
                className="context-toggle-btn"
              >
                {showContext ? "Hide Telemetry Snapshot ▲" : "View Analyzed JSON Telemetry ▼"}
              </button>
              {showContext && (
                <pre className="context-json-box">
                  {JSON.stringify(activeContext, null, 2)}
                </pre>
              )}
            </div>
          )}

          {/* Input Control */}
          <form 
            onSubmit={(e) => { e.preventDefault(); handleSend(inputValue); }} 
            className="advisor-input-form"
          >
            <input
              type="text"
              className="scip-input chat-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask: Why is cement stock low?"
              disabled={loading}
            />
            <button type="submit" disabled={loading || !inputValue.trim()} className="scip-btn scip-btn--primary send-chat-btn">
              Send
            </button>
          </form>
        </div>
      )}

    </div>
  );
};

export default AdvisorChat;
