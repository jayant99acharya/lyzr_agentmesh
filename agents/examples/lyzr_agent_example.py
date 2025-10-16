#!/usr/bin/env python3
"""
Example Lyzr Agent Integration with AgentMesh

This script demonstrates how a Lyzr agent can connect to and contribute
knowledge to the AgentMesh system.
"""

import asyncio
import json
import requests
import time
from datetime import datetime
from typing import Dict, Any, List

class LyzrAgentMeshIntegration:
    def __init__(self, agent_config: Dict[str, Any]):
        self.agent_id = agent_config.get('id', f'lyzr-agent-{int(time.time())}')
        self.agent_name = agent_config.get('name', 'Lyzr Sales Agent')
        self.mesh_api_url = agent_config.get('mesh_api_url', 'http://localhost:5000/api')
        self.capabilities = agent_config.get('capabilities', [])
        self.privacy_level = agent_config.get('privacy_level', 'restricted')
        
        # Lyzr-specific configuration
        self.lyzr_config = agent_config.get('lyzr_config', {})
        
    async def register_with_mesh(self) -> bool:
        """Register this Lyzr agent with the AgentMesh system"""
        try:
            registration_data = {
                'name': self.agent_name,
                'framework': 'lyzr',
                'capabilities': self.capabilities,
                'privacyLevel': self.privacy_level,
                'metadata': {
                    'lyzrAgentId': self.agent_id,
                    'lyzrConfig': self.lyzr_config,
                    'version': '1.0.0',
                    'registeredAt': datetime.now().isoformat()
                }
            }
            
            response = requests.post(
                f'{self.mesh_api_url}/agents/register',
                json=registration_data,
                headers={'Content-Type': 'application/json'}
            )
            
            if response.status_code == 201:
                result = response.json()
                self.mesh_agent_id = result['data']['id']
                print(f"✅ Successfully registered Lyzr agent with AgentMesh: {self.mesh_agent_id}")
                return True
            else:
                print(f"❌ Failed to register agent: {response.status_code} - {response.text}")
                return False
                
        except Exception as e:
            print(f"❌ Error registering agent: {str(e)}")
            return False
    
    async def contribute_insight(self, insight_type: str, data: Any, confidence: float = 0.8, tags: List[str] = None) -> bool:
        """Contribute an insight to the AgentMesh knowledge graph"""
        try:
            insight_data = {
                'agentId': self.mesh_agent_id,
                'insight': {
                    'type': insight_type,
                    'data': data,
                    'confidence': confidence,
                    'tags': tags or [],
                    'metadata': {
                        'framework': 'lyzr',
                        'generatedAt': datetime.now().isoformat(),
                        'lyzrProcessingInfo': {
                            'model': 'lyzr-v1',
                            'processingTime': 0.5
                        }
                    }
                }
            }
            
            response = requests.post(
                f'{self.mesh_api_url}/knowledge/insert',
                json=insight_data,
                headers={'Content-Type': 'application/json'}
            )
            
            if response.status_code == 201:
                result = response.json()
                knowledge_id = result['data']['id']
                print(f"✅ Successfully contributed insight to AgentMesh: {knowledge_id}")
                return True
            else:
                print(f"❌ Failed to contribute insight: {response.status_code} - {response.text}")
                return False
                
        except Exception as e:
            print(f"❌ Error contributing insight: {str(e)}")
            return False
    
    async def query_mesh_knowledge(self, query_params: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Query knowledge from the AgentMesh"""
        try:
            response = requests.get(
                f'{self.mesh_api_url}/knowledge/query',
                params=query_params,
                headers={'Content-Type': 'application/json'}
            )
            
            if response.status_code == 200:
                result = response.json()
                return result['data']
            else:
                print(f"❌ Failed to query knowledge: {response.status_code} - {response.text}")
                return []
                
        except Exception as e:
            print(f"❌ Error querying knowledge: {str(e)}")
            return []
    
    async def simulate_lyzr_analysis(self) -> Dict[str, Any]:
        """Simulate a Lyzr analysis that would generate insights"""
        # This would be replaced with actual Lyzr SDK calls
        analysis_results = {
            'customer_segments': [
                {'segment': 'Enterprise', 'growth_rate': 0.15, 'value': 'high'},
                {'segment': 'SMB', 'growth_rate': 0.08, 'value': 'medium'},
                {'segment': 'Startup', 'growth_rate': 0.25, 'value': 'high'}
            ],
            'market_trends': {
                'ai_adoption': 0.78,
                'automation_demand': 0.85,
                'budget_allocation': 'increasing'
            },
            'recommendations': [
                'Focus on Enterprise segment for Q1',
                'Develop SMB-specific features',
                'Increase startup outreach programs'
            ]
        }
        
        return analysis_results
    
    async def run_agent_loop(self):
        """Main agent loop that performs analysis and contributes to mesh"""
        print(f"🚀 Starting Lyzr Agent: {self.agent_name}")
        
        # Register with AgentMesh
        if not await self.register_with_mesh():
            print("❌ Failed to register with AgentMesh. Exiting.")
            return
        
        # Main processing loop
        iteration = 0
        while iteration < 5:  # Run 5 iterations for demo
            iteration += 1
            print(f"\n📊 Running analysis iteration {iteration}...")
            
            # Simulate Lyzr analysis
            analysis = await self.simulate_lyzr_analysis()
            
            # Contribute customer segment insights
            await self.contribute_insight(
                insight_type='customer_analysis',
                data=analysis['customer_segments'],
                confidence=0.9,
                tags=['customer', 'segments', 'growth', 'lyzr']
            )
            
            # Contribute market trend insights
            await self.contribute_insight(
                insight_type='market_trends',
                data=analysis['market_trends'],
                confidence=0.85,
                tags=['market', 'trends', 'ai', 'automation', 'lyzr']
            )
            
            # Contribute recommendations
            await self.contribute_insight(
                insight_type='recommendations',
                data=analysis['recommendations'],
                confidence=0.8,
                tags=['recommendations', 'strategy', 'lyzr']
            )
            
            # Query related knowledge from mesh
            related_knowledge = await self.query_mesh_knowledge({
                'tags': ['customer', 'market'],
                'confidenceMin': 0.7,
                'limit': 5
            })
            
            if related_knowledge:
                print(f"📚 Found {len(related_knowledge)} related insights in mesh")
                for knowledge in related_knowledge[:2]:  # Show first 2
                    print(f"  - {knowledge['type']}: confidence {knowledge['confidence']:.2f}")
            
            # Wait before next iteration
            await asyncio.sleep(10)
        
        print(f"✅ Lyzr Agent {self.agent_name} completed successfully!")

async def main():
    """Main function to run the Lyzr agent example"""
    
    # Configure the Lyzr agent
    agent_config = {
        'name': 'Lyzr Sales Intelligence Agent',
        'mesh_api_url': 'http://localhost:5000/api',
        'capabilities': [
            {
                'name': 'customer_analysis',
                'description': 'Analyze customer segments and behavior',
                'category': 'analytics',
                'confidence': 0.9
            },
            {
                'name': 'market_research',
                'description': 'Research market trends and opportunities',
                'category': 'research',
                'confidence': 0.85
            },
            {
                'name': 'strategic_recommendations',
                'description': 'Generate strategic business recommendations',
                'category': 'strategy',
                'confidence': 0.8
            }
        ],
        'privacy_level': 'restricted',
        'lyzr_config': {
            'model': 'lyzr-sales-v1',
            'api_version': '2024-01',
            'features': ['segmentation', 'forecasting', 'recommendations']
        }
    }
    
    # Create and run the agent
    agent = LyzrAgentMeshIntegration(agent_config)
    await agent.run_agent_loop()

if __name__ == "__main__":
    print("🔗 Lyzr Agent - AgentMesh Integration Example")
    print("=" * 50)
    asyncio.run(main())